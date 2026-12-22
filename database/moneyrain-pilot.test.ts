import { createHmac } from "node:crypto";
import { receiveMoneyRainQa } from "../lib/providers/moneyrain/intake";
import { mkdtemp, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const migration = readFileSync(resolve(__dirname, "qa/moneyrain-pilot.sql"), "utf8");
let db: PGlite;
let folder: string;
async function record(id: string, units = "7000", user = "qa-alfa") {
  return (await db.query<{result:string}>(
    "select public.record_moneyrain_qa_reward($1::bigint,$2::text,$3::bigint) as result",
    [id,user,units],
  )).rows[0].result;
}
async function allow() {
  await db.exec("insert into moneyrain_qa.participants values ('qa-alfa'),('qa-beta'),('qa-gama'); update moneyrain_qa.gate set enabled=true;");
}
const recordSignedTestReward: Parameters<typeof receiveMoneyRainQa>[2]["record"] = async (id,user,units) => {
  const value = await record(id,units,user);
  if (value === "pending" || value === "duplicate" || value === "conflict" || value === "cap" ||
      value === "invalid" || value === "not_allowed" || value === "disabled") return value;
  throw new Error("Unexpected QA RPC outcome");
};
async function count() {
  return (await db.query<{n:number}>("select count(*)::int as n from moneyrain_qa.pending_events")).rows[0].n;
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "moneyrain-pg-"));
  db = new PGlite(folder);
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(migration);
}, 15000);
afterEach(async () => {
  await db.close();
  await rm(folder, {recursive:true,force:true});
});

describe("MoneyRain persistent QA intake", () => {
  it("fails closed by default, denies unknown accounts and never creates a ledger", async () => {
    expect(await record("100")).toBe("disabled");
    await allow();
    expect(await record("100", "7000", "outside")).toBe("not_allowed");
    expect(await record("100", "0")).toBe("invalid");
    expect(await count()).toBe(0);
    expect((await db.query("select to_regclass('public.ledger_transactions') as result")).rows)
      .toEqual([{result:null}]);
  });

  it("stores a pending event once across a database restart and rejects a conflicting retry", async () => {
    await allow();
    expect(await record("100", "7001")).toBe("pending");
    await db.close();
    db = new PGlite(folder);
    expect(await record("100", "7001")).toBe("duplicate");
    expect(await record("100","7000")).toBe("conflict");
    expect(await record("100","7001","qa-beta")).toBe("conflict");
    expect((await db.query("select user_half_units::text as u, freearn_half_units::text as f from moneyrain_qa.pending_events")).rows)
      .toEqual([{u:"7001",f:"7001"}]);
  }, 15000);

  it("feeds a signed callback through persistent intake; retries never create another row", async () => {
    await allow();
    const secret = "local-postgres-example-signing-key-only";
    const raw = Buffer.from(JSON.stringify({
      publisher_id:3071, site:"freearn-qa", event:"reward.completed", status:"completed",
      ad_type:"hourly", view_id:1234, external_uid:"qa-alfa", reward_usdt:"0.00007001",
    }));
    const signature = "sha256="+createHmac("sha256",secret).update(raw).digest("hex");
    const opts = {secret, publisherId:3071, site:"freearn-qa",
      record:recordSignedTestReward};
    expect(await receiveMoneyRainQa(raw,signature,opts)).toEqual({status:200,outcome:"pending"});
    expect(await receiveMoneyRainQa(raw,signature,opts)).toEqual({status:200,outcome:"duplicate"});
    expect(await count()).toBe(1);
  });

  it("keeps a single row for simultaneous application requests and caps each participant", async () => {
    await allow();
    expect((await Promise.all([record("100"),record("100")])).sort()).toEqual(["duplicate","pending"]);
    expect(await record("101","100001")).toBe("cap");
    expect(await record("101")).toBe("pending");
    expect(await record("102")).toBe("cap");
    expect(await count()).toBe(2);
  });

  it("cannot be invoked by anonymous or regular authenticated sessions", async () => {
    await allow();
    for (const role of ["anon","authenticated"]) {
      await db.exec("set role " + role);
      await expect(record("100")).rejects.toThrow("permission denied");
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await expect(db.query("select * from moneyrain_qa.pending_events")).rejects.toThrow("permission denied");
    expect(await record("100")).toBe("pending");
    await db.exec("reset role");
    expect(await count()).toBe(1);
  });

  it("enforces the fixed QA-wide amount ceiling", async () => {
    await allow();
    let n=100;
    for(const user of ["qa-alfa","qa-beta","qa-gama"]) {
      for(let j=0;j<2;j++) expect(await record(String(n++),"100000",user)).toBe("pending");
    }
    expect(await record(String(n),"1","qa-alfa")).toBe("cap");
    expect((await db.query("select sum(provider_units)::text as total from moneyrain_qa.pending_events")).rows)
      .toEqual([{total:"600000"}]);
  });
});
