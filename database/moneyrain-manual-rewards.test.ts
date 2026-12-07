import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll,beforeAll,describe,expect,it } from "vitest";

const db=new PGlite();
const user="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const admin="bbbbbbbb-cccc-dddd-eeee-ffffffffffff";
const other="cccccccc-dddd-eeee-ffff-000000000000";
let token:string;
let otherToken:string;
const call=async (statement:string,args:unknown[]) =>
  (await db.query<{outcome:string}>(statement,args)).rows[0].outcome;
const add=(id:number,amount:number,account=token,kind="hourly") =>
  call("select public.record_moneyrain_reward($1::bigint,$2::uuid,$3::text,$4::bigint) as outcome",[id,account,kind,amount]);
const review=(id:number,action:string,reviewer=admin) =>
  call("select public.review_moneyrain_reward($1::bigint,$2::text,$3::uuid) as outcome",[id,action,reviewer]);
const cents=async()=> (await db.query<{c:number}>("select coalesce(sum(amount_cents),0)::int as c from public.ledger_transactions")).rows[0].c;
beforeAll(async()=>{
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);");
  await db.exec(readFileSync(resolve(__dirname,"schema.sql"),"utf8"));
  await db.exec(readFileSync(resolve(__dirname,"migrations/020_moneyrain_manual_rewards.sql"),"utf8"));
  for (const id of [user,other,admin]) {
    await db.query("insert into auth.users values($1::uuid)",[id]);
    await db.query("insert into public.profiles(id,email,country) values($1::uuid,'test@example.invalid','XX')",[id]);
  }
  token=await call("select public.ensure_moneyrain_identity($1::uuid) as outcome",[user]);
  otherToken=await call("select public.ensure_moneyrain_identity($1::uuid) as outcome",[other]);
},20000);
afterAll(async()=>db.close());

describe("MoneyRain separate pending queue with real PostgreSQL-compatible ledger",()=>{
  it("allocates a stable opaque ID distinct from the user ID", async()=>{
    expect(token).not.toBe(user);
    expect(await call("select public.ensure_moneyrain_identity($1::uuid) as outcome",[user])).toBe(token);
  });
  it("enqueues exactly once and never credits on callback",async()=>{
    expect(await add(90,7001)).toBe("pending");
    expect(await add(90,7001)).toBe("duplicate");
    expect(await add(90,7001,otherToken)).toBe("conflict");
    expect(await add(90,7000)).toBe("conflict");
    expect(await add(93,1,"00000000-0000-0000-0000-000000000000")).toBe("unknown_user");
    expect(await cents()).toBe(0);
  });
  it("retains each fraction until a second manually approved reward crosses a cent",async()=>{
    expect(await add(91,1_000_000)).toBe("pending");
    expect(await add(92,1_000_000)).toBe("pending");
    expect(await cents()).toBe(0);
    expect(await review(91,"approved")).toBe("approved");
    expect(await cents()).toBe(0);
    expect(await review(92,"approved")).toBe("approved");
    expect(await cents()).toBe(1);
    expect(await review(92,"approved")).toBe("already_reviewed");
    expect(await cents()).toBe(1);
  });
  it("never credits a rejected review; unknown reviewer is rejected",async()=>{
    expect(await add(94,2_000_000)).toBe("pending");
    expect(await review(94,"approved","00000000-0000-0000-0000-000000000000")).toBe("invalid");
    expect(await review(94,"rejected")).toBe("rejected");
    expect(await review(94,"approved")).toBe("already_reviewed");
    expect(await cents()).toBe(1);
  });
  it("rolls back approval if the ledger insert fails, preserving the pending event",async()=>{
    expect(await add(95,2_000_000)).toBe("pending");
    await db.exec("create function public.reject_test_insert() returns trigger language plpgsql as $$ begin raise exception 'test injection'; end $$; create trigger test_injected_failure before insert on public.ledger_transactions for each row execute function public.reject_test_insert();");
    await expect(review(95,"approved")).rejects.toThrow("test injection");
    expect((await db.query("select state from public.moneyrain_reward_reviews where view_id=95")).rows).toEqual([{state:"pending"}]);
    await db.exec("drop trigger test_injected_failure on public.ledger_transactions; drop function public.reject_test_insert();");
    expect(await cents()).toBe(1);
  });
  it("does not grant access to ordinary users", async()=>{
    await db.exec("set role authenticated");
    try {
      await expect(add(100,7001)).rejects.toThrow("permission denied");
      await expect(review(95,"approved")).rejects.toThrow("permission denied");
      await expect(db.query("select * from public.moneyrain_reward_reviews")).rejects.toThrow("permission denied");
    } finally { await db.exec("reset role"); }
  });
});
