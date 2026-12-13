import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, expect, it } from "vitest";

const db = new PGlite();
const user = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const admin = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";
const other = "cccccccc-dddd-eeee-ffff-000000000000";
let uid: string, otherUid: string;
const call = async (q: string, p: unknown[]) => (await db.query<{ r: string }>(q, p)).rows[0].r;
const send = (id: string, amount: number, reverse = false, token = uid) =>
  call("select public.record_oiii_review($1,$2::uuid,$3::bigint,$4::bool) r", [id, token, amount, reverse]);
const resolve = (id: string, action: string, amount: number | null, by = admin) =>
  call("select public.resolve_oiii_review($1,$2,$3::uuid,$4::bigint) r", [id, action, by, amount]);
const balance = async () => (await db.query<{ c: number }>("select coalesce(sum(amount_cents),0)::int c from public.ledger_transactions")).rows[0].c;
const identity = (id: string) => call("select public.ensure_oiii_identity($1::uuid) r", [id]);

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);");
  await db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("./migrations/20261212061800_oiii_manual_reviews.sql", import.meta.url), "utf8"));
  for (const id of [user, admin, other]) {
    await db.query("insert into auth.users values($1::uuid)", [id]);
    await db.query("insert into public.profiles(id,email,country) values($1::uuid,'test@example.invalid','XX')", [id]);
  }
  uid = await identity(user);
  otherUid = await identity(other);
}, 20_000);

afterAll(async () => db.close());

it("issues a stable opaque ID and holds callbacks without touching balances", async () => {
  expect(uid).not.toBe(user);
  expect(await identity(user)).toBe(uid);
  expect(await send("A", 1_000_000)).toBe("pending");
  expect(await send("A", 1_000_000)).toBe("duplicate");
  expect(await send("A", 1_000_000, false, otherUid)).toBe("conflict");
  expect(await send("A", 1_000_001)).toBe("conflict");
  expect(await send("unknown", 1, false, user)).toBe("unknown_user");
  expect(await balance()).toBe(0);
});

it("requires matching publisher payout, preserves fractions, and credits only once", async () => {
  expect(await send("B", 1_000_000)).toBe("pending");
  expect(await resolve("A", "approve", null)).toBe("amount_mismatch");
  expect(await resolve("A", "approve", 500_000)).toBe("amount_mismatch");
  expect(await resolve("A", "approve", 1_000_000)).toBe("approved");
  expect(await balance()).toBe(0);
  expect(await resolve("B", "approve", 1_000_000)).toBe("approved");
  expect(await resolve("B", "approve", 1_000_000)).toBe("already_reviewed");
  expect(await balance()).toBe(1);
});

it("voids pre-approval reversals, including reversal arriving first", async () => {
  expect(await send("C", 2_000_000, true)).toBe("reversed");
  expect(await send("C", 2_000_000)).toBe("duplicate");
  expect(await resolve("C", "approve", 2_000_000)).toBe("already_reviewed");
  expect(await send("D", 2_000_000)).toBe("pending");
  expect(await send("D", 2_000_000, true)).toBe("reversed");
  expect(await resolve("D", "approve", 2_000_000)).toBe("already_reviewed");
  expect(await balance()).toBe(1);
});

it("queues post-approval reversal and applies it exactly once only after reconciliation", async () => {
  expect(await send("A", 1_000_000, true)).toBe("reversal_pending");
  expect(await send("A", 1_000_000, true)).toBe("duplicate");
  expect(await send("E", 2_000_000)).toBe("pending");
  expect(await resolve("E", "approve", 2_000_000)).toBe("resolve_reversal_first");
  expect(await resolve("A", "reverse", 100_000)).toBe("amount_mismatch");
  expect(await balance()).toBe(1);
  expect(await resolve("A", "reverse", 1_000_000)).toBe("reversed");
  expect(await resolve("A", "reverse", 1_000_000)).toBe("already_reviewed");
  expect(await balance()).toBe(0);
  expect(await resolve("E", "reject", null)).toBe("rejected");
});

it("blocks non-service-role reads and RPC access", async () => {
  await db.exec("set role authenticated");
  try {
    await expect(send("F", 2_000_000)).rejects.toThrow("permission denied");
    await expect(resolve("E", "approve", 2_000_000)).rejects.toThrow("permission denied");
    await expect(db.query("select * from public.oiii_reviews")).rejects.toThrow("permission denied");
  } finally { await db.exec("reset role"); }
});
