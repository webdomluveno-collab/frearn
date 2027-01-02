import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

const db = new PGlite();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const inviter = id(1), other = id(2), existing = id(3);
let inviteCode: string, otherCode: string;
const signup = (userId: string, metadata: Record<string, unknown>) =>
  db.query("insert into auth.users(id,raw_user_meta_data) values($1,$2)", [userId, JSON.stringify(metadata)]);
const getCode = async (userId: string) =>
  (await db.query<{ code: string | null }>("select public.get_or_create_referral_code($1) as code",[userId])).rows[0].code;
const attributions = () => db.query<{ referred_user_id:string; inviter_user_id:string }>("select referred_user_id,inviter_user_id from public.referral_attributions order by referred_user_id");

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
    create table public.ledger_transactions(id uuid primary key, amount_cents int);`);
  await signup(inviter, {});
  await signup(other, {});
  await signup(existing, {});
  await db.exec(readFileSync(resolve(__dirname,"migrations/20270102153000_referral_foundation.sql"),"utf8"));
}, 30000);
afterAll(async () => { await db.close(); });

describe("referral attribution foundation, in an isolated database", () => {
  it("defaults to disabled and does not issue codes or credit ledger rows", async () => {
    await db.exec("set role service_role");
    expect(await getCode(inviter)).toBeNull();
    await db.exec("reset role");
    // Simulate direct API signup with a valid-looking token while disabled.
    await signup(id(4), { referral_code: "a".repeat(32) });
    expect((await attributions()).rows).toEqual([]);
    expect((await db.query("select * from public.referral_codes")).rows).toEqual([]);
    expect((await db.query("select * from public.ledger_transactions")).rows).toEqual([]);
  });
  it("only owner can switch on attribution, issues stable unique opaque codes", async () => {
    await db.exec("set role service_role");
    await expect(db.exec("update public.referral_program_settings set attribution_enabled=true")).rejects.toThrow();
    await db.exec("reset role");
    await db.exec("update public.referral_program_settings set attribution_enabled=true");
    await db.exec("set role service_role");
    inviteCode = (await getCode(inviter))!;
    otherCode = (await getCode(other))!;
    expect(inviteCode).toMatch(/^[0-9a-f]{32}$/);
    expect(await getCode(inviter)).toBe(inviteCode);
    expect(otherCode).not.toBe(inviteCode);
    await db.exec("reset role");
  });
  it("matches valid codes only at signup, never accepts supplied user IDs, aliases, or existing-account metadata edits", async () => {
    await signup(id(5), { referral_code: inviteCode });
    await signup(id(6), { referral_code: otherCode });
    await signup(id(7), { referral_code: inviter });
    await signup(id(8), { referral_code: { code: inviteCode } });
    await signup(id(9), { referral_code: "a".repeat(32) });
    await signup(id(10), { referral_code: inviteCode.toUpperCase() });
    await db.query("update auth.users set raw_user_meta_data=$1 where id=$2", [JSON.stringify({referral_code:inviteCode}),existing]);
    await db.query("update auth.users set raw_user_meta_data=$1 where id=$2", [JSON.stringify({referral_code:otherCode}),id(5)]);
    expect((await attributions()).rows).toEqual([
      { referred_user_id:id(5), inviter_user_id:inviter },
      { referred_user_id:id(6), inviter_user_id:other },
    ]);
    await expect(db.query("insert into public.referral_attributions(referred_user_id,inviter_user_id) values($1,$2)",[id(5),other])).rejects.toThrow();
    await expect(db.query("insert into public.referral_attributions(referred_user_id,inviter_user_id) values($1,$1)",[existing])).rejects.toThrow();
    expect((await db.query("select * from public.ledger_transactions")).rows).toEqual([]);
  });
  it("never exposes tables or the code-creation RPC to users", async () => {
    for (const role of ["anon","authenticated"]) {
      await db.exec("set role " + role);
      for (const table of ["referral_program_settings","referral_codes","referral_attributions"]) {
        await expect(db.query("select * from public."+table)).rejects.toThrow();
      }
      await expect(getCode(inviter)).rejects.toThrow();
      await expect(db.query("insert into public.referral_attributions(referred_user_id,inviter_user_id) values($1,$2)",[existing,inviter])).rejects.toThrow();
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await expect(db.query("insert into public.referral_attributions(referred_user_id,inviter_user_id) values($1,$2)",[existing,inviter])).rejects.toThrow();
    await expect(db.query("update public.referral_attributions set inviter_user_id=$1 where referred_user_id=$2",[other,id(5)])).rejects.toThrow();
    await expect(db.query("update public.referral_codes set code=$1 where user_id=$2",[otherCode,inviter])).rejects.toThrow();
    await db.exec("reset role");
  });
  it("does not accept further attribution via valid existing code after DB gate is turned off", async () => {
    await db.exec("update public.referral_program_settings set attribution_enabled=false");
    await signup(id(11), {referral_code:inviteCode});
    await db.exec("set role service_role");
    expect(await getCode(inviter)).toBeNull();
    await db.exec("reset role");
    expect((await attributions()).rows).toHaveLength(2);
  });
  it("removes inviter codes and relationship data on account deletion", async () => {
    await db.query("delete from auth.users where id=$1",[inviter]);
    expect((await db.query("select * from public.referral_codes where user_id=$1",[inviter])).rows).toEqual([]);
    expect((await attributions()).rows).toEqual([{referred_user_id:id(6),inviter_user_id:other}]);
    await db.query("delete from auth.users where id=$1",[id(6)]);
    expect((await attributions()).rows).toEqual([]);
  });
});
