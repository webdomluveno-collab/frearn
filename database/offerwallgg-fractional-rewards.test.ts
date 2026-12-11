import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new PGlite();
const user = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const other = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";

async function record(tx: string, units: number, status = "credited", account = user) {
  const { rows } = await db.query<{ outcome: string }>(
    "select outcome from public.process_offerwallgg_conversion($1,$2,$3,$4,0)",
    [account, tx, status, units],
  );
  return rows[0].outcome;
}

async function balance(account = user) {
  return (await db.query<{ cents: number }>(
    "select coalesce(sum(amount_cents),0)::int as cents from public.ledger_transactions where provider='offerwallgg' and user_id=$1",
    [account],
  )).rows[0].cents;
}

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);");
  await db.exec(readFileSync(resolve(__dirname, "schema.sql"), "utf8"));
  await db.exec(readFileSync(resolve(__dirname, "migrations/019_offerwallgg_atomic_rewards.sql"), "utf8"));
  for (const id of [user, other]) {
    await db.query("insert into auth.users values($1)", [id]);
    await db.query("insert into public.profiles(id,email,country) values($1,'qa@example.invalid','XX')", [id]);
  }
  await db.query("select set_config('request.jwt.claims',$1,false)", ['{"role":"service_role"}']);
}, 20_000);
afterAll(async () => db.close());

it("retains verified 0.0051-cent ads, settles only whole cents, and reverses exactly once", async () => {
  // 196 × 0.0051 = 0.9996 cents. The 197th brings it to 1.0047.
  for (let i = 1; i <= 196; i++) {
    expect(await record("ad_" + i, 51)).toBe("fractional_recorded");
  }
  expect(await balance()).toBe(0);
  expect(await record("other_ad", 51, "credited", other)).toBe("fractional_recorded");
  expect(await balance()).toBe(0);
  expect(await balance(other)).toBe(0);
  expect(await record("ad_197", 51)).toBe("credited");
  expect(await record("ad_197", 51)).toBe("duplicate");
  expect(await balance()).toBe(1);
  expect((await db.query<{ units: number }>(
    "select sum((raw_payload->>'units4')::int)::int as units from public.provider_events where provider='offerwallgg' and processing_status='processed' and user_id=$1",
    [user],
  )).rows[0].units).toBe(10047);
  expect(await record("ad_197", -51, "reversed")).toBe("reversed");
  expect(await record("ad_197", -51, "reversed")).toBe("duplicate");
  expect(await balance()).toBe(0);
}, 20_000);
