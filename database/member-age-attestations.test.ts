import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

const db = new PGlite();
const eligible = "11111111-1111-4111-8111-111111111111";
const existing = "22222222-2222-4222-8222-222222222222";
const stringFalse = "33333333-3333-4333-8333-333333333333";
const missing = "44444444-4444-4444-8444-444444444444";
const falseValue = "55555555-5555-4555-8555-555555555555";

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
    insert into auth.users values ('${existing}', '{"age_confirmed_18_plus":true}');`);
  await db.exec(readFileSync(resolve(__dirname, "migrations/20261231131500_member_age_attestations.sql"), "utf8"));
}, 30000);
afterAll(async () => { await db.close(); });

describe("minimal age assertion", () => {
  it("does not falsely backfill arbitrary existing user metadata", async () => {
    expect((await db.query("select * from public.member_age_attestations")).rows).toEqual([]);
  });
  it("records only explicit JSON boolean true on new signup", async () => {
    await db.query("insert into auth.users values ($1,$2),($3,$4),($5,$6),($7,$8)",
      [eligible, '{"age_confirmed_18_plus":true}', stringFalse, '{"age_confirmed_18_plus":"true"}',
      missing, '{}', falseValue, '{"age_confirmed_18_plus":false}']);
    const result = await db.query("select user_id,policy_version,source from public.member_age_attestations");
    expect(result.rows).toEqual([{ user_id: eligible, policy_version: "18-plus-v1", source: "signup" }]);
  });
  it("prevents user-level direct insert, update, and other-record read", async () => {
    for (const role of ["anon","authenticated"]) {
      await db.exec("set role " + role);
      await expect(db.query("select * from public.member_age_attestations")).rejects.toThrow();
      await expect(db.query("insert into public.member_age_attestations values ($1,'18-plus-v1','earn_confirmation',now())",[existing])).rejects.toThrow();
      await expect(db.query("update public.member_age_attestations set user_id=$1",[existing])).rejects.toThrow();
      await db.exec("reset role");
    }
  });
  it("allows idempotent backend confirmation without replacing original timestamp", async () => {
    await db.exec("set role service_role");
    await db.query("insert into public.member_age_attestations(user_id,policy_version,source) values($1,'18-plus-v1','earn_confirmation') on conflict do nothing",[existing]);
    const first = (await db.query("select * from public.member_age_attestations where user_id=$1",[existing])).rows;
    await db.query("insert into public.member_age_attestations(user_id,policy_version,source) values($1,'18-plus-v1','earn_confirmation') on conflict do nothing",[existing]);
    expect((await db.query("select * from public.member_age_attestations where user_id=$1",[existing])).rows).toEqual(first);
    await db.exec("reset role");
  });
  it("deletes the declaration on account erasure", async () => {
    await db.query("delete from auth.users where id=$1",[eligible]);
    expect((await db.query("select * from public.member_age_attestations where user_id=$1",[eligible])).rows).toEqual([]);
  });
});
