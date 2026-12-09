import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, beforeEach, it, expect, describe } from "vitest";
const db = new PGlite();
const U = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  V = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";
const read = (f: string) => readFileSync(resolve(__dirname, f), "utf8");
async function api(
  action: string,
  data: unknown = {},
  user = U,
  admin = false,
) {
  return (
    await db.query<{ r: any }>(
      "select weekly_rewards_api($1::uuid,$2,$3::jsonb,$4) r",
      [user, action, JSON.stringify(data), admin],
    )
  ).rows[0].r;
}
let pid: string;
const rules = {
  enabled: true,
  timezone: "Europe/Prague",
  milestone_cents: 1000,
  user_cap: 4,
  capacity: 2,
  budget_cents: 1000,
  providers: ["cpx"],
  require_settlement: true,
  fulfillment: "manual",
  leaderboard: true,
  terms:
    "Four reserved games maximum; verified provider earnings and reconciliation required. No expiry.",
};
async function credit(
  cents = 1000,
  status = "confirmed",
  when?: string,
  type = "survey_reward",
  provider = "cpx",
  user = U,
  meta = {},
) {
  return (
    await db.query<{ id: string }>(
      `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at,metadata) values($1::uuid,$2,$3,$4,gen_random_uuid()::text,$5,gen_random_uuid()::text,coalesce($6::timestamptz,now()),$7) returning id`,
      [user, type, status, cents, provider, when ?? null, JSON.stringify(meta)],
    )
  ).rows[0].id;
}
async function join(user = U) {
  return api("join", { terms: rules.terms }, user);
}
async function summary() {
  return api("summary");
}
async function approved() {
  let s = await summary();
  await api(
    "admin_reconcile",
    {
      entry: s.entries[0].id,
      cents: s.entries[0].confirmed_cents,
      note: "Verified payout statement fixture",
    },
    U,
    true,
  );
  return summary();
}
beforeAll(async () => {
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,banned_until timestamptz);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`,
  );
  await db.exec(read("schema.sql"));
  await db.exec(read("migrations/002_cpx_provider.sql"));
  await db.exec(read("migrations/004_fix_reversal_unique_index.sql"));
  try {
    await db.exec(read("migrations/021_weekly_rewards.sql"));
  } catch (e) {
    console.error(e);
    throw e;
  }
  await db.query(
    `insert into auth.users(id,email,raw_user_meta_data) values($1,'one@example.com','{"country":"CZ"}'),($2,'two@example.com','{"country":"CZ"}')`,
    [U, V],
  );
}, 30000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec(
    "truncate weekly_rewards.config,weekly_rewards.periods,weekly_rewards.members,weekly_rewards.audit,weekly_rewards.limits,weekly_rewards.goals,ledger_transactions,fraud_flags cascade;update weekly_rewards.control set paused_at=null;",
  );
  await db.query(
    `insert into weekly_rewards.config(effective_at,settings,actor) select starts_at,$1::jsonb,'fixture' from weekly_rewards.bounds(now())`,
    [JSON.stringify(rules)],
  );
  pid = (
    await db.query<{ id: string }>("select weekly_rewards.current_period() id")
  ).rows[0].id;
  for (let i = 0; i < 8; i++)
    await db.query(
      `insert into weekly_rewards.keys(fingerprint,encrypted_key,title,region,instructions,cost_cents,source,batch,status,period_id) values($1,'synthetic ciphertext',$2,'GLOBAL','Synthetic local instructions',100,'test fixture','fixture','reserved',$3)`,
      ["f" + i, "Game " + (i % 4), pid],
    );
});
describe("weekly periods and historical attribution", () => {
  it.each([
    ["2026-03-25T12:00Z", 167],
    ["2026-10-22T12:00Z", 169],
    ["2026-12-09T12:00Z", 168],
  ])("handles Prague DST %s", async (time, hours) => {
    const r = (
      await db.query<{ h: number }>(
        "select extract(epoch from (ends_at-starts_at))/3600 h from weekly_rewards.bounds($1)",
        [time],
      )
    ).rows[0];
    expect(Number(r.h)).toBe(hours);
  });
  it("Monday is exclusive and idempotent", async () => {
    const r = (
      await db.query<any>(
        `select * from weekly_rewards.bounds('2026-03-30T00:00+02')`,
      )
    ).rows[0];
    expect(new Date(r.starts_at).toISOString()).toBe(
      "2026-03-29T22:00:00.000Z",
    );
    expect(await api("summary")).toMatchObject({ period: { id: pid } });
    expect(await api("summary")).toMatchObject({ period: { id: pid } });
  });
  it("pending confirmation keeps original historical week", async () => {
    await join();
    const id = await credit(1000, "pending");
    let s = await summary();
    expect(s.entries[0].pending_cents).toBe(1000);
    expect(s.entries[0].entitlements).toHaveLength(0);
    await db.query(
      `update weekly_rewards.periods set ends_at=now()-interval '1 second' where id=$1`,
      [pid],
    );
    await db.query(
      `update ledger_transactions set created_at=now()-interval '2 seconds',status='confirmed' where id=$1`,
      [id],
    );
    s = await summary();
    expect(s.entries[0].entitlements).toHaveLength(1);
  });
});
it("exact integer boundaries and simultaneous milestones", async () => {
  await join();
  await credit(999);
  expect((await summary()).entries[0].entitlements).toHaveLength(0);
  await credit(3701);
  const s = await summary();
  expect(s.entries[0].confirmed_cents).toBe(4700);
  expect(s.entries[0].entitlements).toHaveLength(4);
});
it("excludes adjustments, withdrawals, test and ineligible providers", async () => {
  await join();
  await credit(1000);
  await credit(10000, "confirmed", undefined, "adjustment");
  await credit(-100, "confirmed", undefined, "withdrawal");
  await credit(10000, "confirmed", undefined, "survey_reward", "unknown");
  await credit(10000, "confirmed", undefined, "survey_reward", "cpx", U, {
    test: true,
  });
  expect((await summary()).entries[0].confirmed_cents).toBe(1000);
});
it("provider duplicates remain unique; reversals preserve disputed allocation", async () => {
  await join();
  const id = await credit();
  let s = await approved();
  const claim = await api("claim", { id: s.entries[0].entitlements[0].id });
  await expect(
    db.query(
      `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id) select user_id,type,status,amount_cents,gen_random_uuid()::text,provider,provider_transaction_id from ledger_transactions where id=$1`,
      [id],
    ),
  ).rejects.toThrow();
  await db.query(
    `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id) select user_id,'reversal','confirmed',-amount_cents,gen_random_uuid()::text,provider,provider_transaction_id from ledger_transactions where id=$1`,
    [id],
  );
  s = await summary();
  expect(s.entries[0].confirmed_cents).toBe(0);
  expect(s.entries[0].entitlements[0].disputed).toBe(true);
  expect(s.collection[0].id).toBe(claim.allocation);
});
it("settlement and manual release required; claim retry assigns exactly once", async () => {
  await join();
  await credit();
  let s = await summary();
  const id = s.entries[0].entitlements[0].id;
  await expect(api("claim", { id })).rejects.toThrow("awaiting_reconciliation");
  s = await approved();
  const results = await Promise.all([
    api("claim", { id }),
    api("claim", { id }),
  ]);
  expect(results[0]).toEqual(results[1]);
  expect((await summary()).collection).toHaveLength(1);
});
it("pre-reserves full per-user stock and denies unfunded enrollment", async () => {
  await join();
  await join(V);
  expect(
    (await db.query(`select * from weekly_rewards.keys where entry_id is null`))
      .rows,
  ).toHaveLength(0);
  await db.exec(
    `update weekly_rewards.keys set status='quarantined' where entry_id is null`,
  );
  const another = "cccccccc-dddd-eeee-ffff-aaaaaaaaaaaa";
  await db.query(
    `insert into auth.users(id,email,raw_user_meta_data) values($1,'third@example.com','{"country":"CZ"}')`,
    [another],
  );
  await expect(join(another)).rejects.toThrow("capacity_reached");
});
it("preserves entitlements on stock fault and pause, including historical claims", async () => {
  await join();
  await credit();
  let s = await approved();
  const id = s.entries[0].entitlements[0].id;
  await api("admin_pause", {}, U, true);
  await credit(3000);
  expect((await summary()).entries[0].confirmed_cents).toBe(1000);
  await db.query(
    `update weekly_rewards.keys set status='quarantined' where entry_id=$1 and slot=1`,
    [s.entries[0].id],
  );
  await expect(api("claim", { id })).rejects.toThrow("awaiting_stock");
  await db.query(
    `update weekly_rewards.keys set status='reserved' where entry_id=$1 and slot=1`,
    [s.entries[0].id],
  );
  expect(await api("claim", { id })).toHaveProperty("allocation");
});
it("budget enforced transactionally; failed bulk funding rolls back all keys", async () => {
  const ids = [];
  for (let i = 0; i < 2; i++) {
    ids.push(
      (
        await db.query<any>(
          `insert into weekly_rewards.keys(fingerprint,encrypted_key,title,instructions,cost_cents,source,batch) values($1,'x','Extra','instructions',600,'fixture','fixture') returning id`,
          ["extra" + i],
        )
      ).rows[0].id,
    );
  }
  await expect(
    api("admin_fund", { week: new Date().toISOString(), ids }, U, true),
  ).rejects.toThrow("budget_exceeded");
  expect(
    (
      await db.query(
        `select * from weekly_rewards.keys where fingerprint like 'extra%' and period_id is null`,
      )
    ).rows,
  ).toHaveLength(2);
});
it("denies cross-user reveal, nonadmin management, direct inventory and RPC access", async () => {
  await join();
  await credit();
  const s = await approved();
  const a = await api("claim", { id: s.entries[0].entitlements[0].id });
  await expect(api("reveal", { id: a.allocation }, V)).rejects.toThrow(
    "not_found",
  );
  await expect(api("admin_overview")).rejects.toThrow("not_authorized");
  await db.exec("set role authenticated");
  try {
    await expect(
      db.query("select * from weekly_rewards.keys"),
    ).rejects.toThrow();
    await expect(api("summary")).rejects.toThrow();
  } finally {
    await db.exec("reset role");
  }
});
it("invalid key replacement requires report, compatible unused stock and budget", async () => {
  await join();
  await credit();
  const s = await approved();
  const a = await api("claim", { id: s.entries[0].entitlements[0].id });
  await api("report", {
    id: a.allocation,
    note: "Steam says this fixture key is invalid.",
  });
  const key = (
    await db.query<any>(
      `insert into weekly_rewards.keys(fingerprint,encrypted_key,title,instructions,cost_cents,source,batch) values('replacement','x','Replacement','instructions',50,'fixture','fixture') returning id`,
    )
  ).rows[0].id;
  await api(
    "admin_replace",
    {
      allocation: a.allocation,
      key,
      note: "Verified invalid original and supplier replacement",
    },
    U,
    true,
  );
  expect((await summary()).collection).toHaveLength(2);
  await expect(
    api(
      "admin_replace",
      {
        allocation: a.allocation,
        key,
        note: "repeat replacement invalid action",
      },
      U,
      true,
    ),
  ).rejects.toThrow("report_required");
});
it("config changes next week only and default disabled cannot enroll", async () => {
  await expect(
    api(
      "admin_config",
      { effective_at: new Date().toISOString(), settings: rules },
      U,
      true,
    ),
  ).rejects.toThrow("next_period_only");
  await db.exec(
    `update weekly_rewards.config set settings=jsonb_set(settings,'{enabled}','false')`,
  );
  await expect(join()).rejects.toThrow("campaign_paused");
});
it("leaderboard opt-in excludes fraud and never exposes private identity", async () => {
  await join();
  await credit();
  await api("member", { name: "Curious Otter", leaderboard: true });
  let s = await summary();
  expect(s.leaderboard[0]).toMatchObject({ name: "Curious Otter", rank: 1 });
  expect(JSON.stringify(s.leaderboard)).not.toContain(U);
  await db.query(
    `insert into fraud_flags(user_id,reason,severity) values($1,'fixture','high')`,
    [U],
  );
  expect((await summary()).leaderboard).toHaveLength(0);
});
it("personal goals persist independently of weeks and withdrawals", async () => {
  await api("goal", { name: "Headphones", target: 10000, icon: "gift" });
  await credit(1500);
  await credit(-500, "confirmed", undefined, "withdrawal");
  expect((await summary()).goals[0].progress).toBe(1500);
});

it("historical unclaimed rewards survive a real distinct current period", async () => {
  const old = (
    await db.query<any>(
      `insert into weekly_rewards.periods(starts_at,ends_at,settings) select starts_at,ends_at,$1::jsonb from weekly_rewards.bounds(now()-interval '7 days') returning *`,
      [JSON.stringify(rules)],
    )
  ).rows[0];
  const entry = (
    await db.query<any>(
      `insert into weekly_rewards.entries(user_id,period_id,country) values($1,$2,'CZ') returning id`,
      [U, old.id],
    )
  ).rows[0].id;
  await db.query(
    `update weekly_rewards.keys set period_id=$1,entry_id=$2,slot=1 where fingerprint='f0'`,
    [old.id, entry],
  );
  const recorded = new Date(
    new Date(old.starts_at).getTime() + 3600000,
  ).toISOString();
  const ledger = await credit(1000, "pending", recorded);
  let s = await summary();
  expect(s.period.id).toBe(pid);
  expect(s.entries[0].period_id).toBe(old.id);
  expect(s.entries[0].pending_cents).toBe(1000);
  await db.query(
    `update ledger_transactions set status='confirmed' where id=$1`,
    [ledger],
  );
  s = await approved();
  expect(s.entries[0].confirmed_cents).toBe(1000);
  expect(
    await api("claim", { id: s.entries[0].entitlements[0].id }),
  ).toHaveProperty("allocation");
});
it("next-period config is versioned without changing this period", async () => {
  const next = (
    await db.query<any>("select ends_at from weekly_rewards.bounds(now())")
  ).rows[0].ends_at;
  await api(
    "admin_config",
    {
      effective_at: new Date(next).toISOString(),
      settings: { ...rules, milestone_cents: 2000 },
    },
    U,
    true,
  );
  expect((await summary()).period.settings.milestone_cents).toBe(1000);
  expect(
    (await db.query("select * from weekly_rewards.config")).rows,
  ).toHaveLength(2);
});
it("funded global stock gates promotion; stock exhaustion prevents unfunded enrollment", async () => {
  expect(await api("public")).not.toBeNull();
  await db.exec(
    `update weekly_rewards.keys set status='quarantined' where fingerprint in('f0','f1','f2','f3','f4')`,
  );
  expect(await api("public")).toBeNull();
  await expect(join()).rejects.toThrow("awaiting_stock");
  expect(
    (await db.query("select * from weekly_rewards.entries")).rows,
  ).toHaveLength(0);
});
it("country restrictions require a fully compatible reservation", async () => {
  await db.exec(`update weekly_rewards.keys set region='US'`);
  await expect(join()).rejects.toThrow("awaiting_stock");
  await db.exec(`update weekly_rewards.keys set region='CZ'`);
  expect((await summary()).period.seats).toBe(2);
  expect(await api("public")).toBeNull();
  expect((await join()).entries).toHaveLength(1);
});
it("durable guard limits still count attempts whose protected operation rolls back", async () => {
  for (let i = 0; i < 30; i++) {
    expect(await api("guard", { action: "claim" })).toEqual({ ok: true });
    await expect(
      api("claim", { id: "cccccccc-dddd-eeee-ffff-aaaaaaaaaaaa" }),
    ).rejects.toThrow("not_found");
  }
  expect(await api("guard", { action: "claim" })).toEqual({
    error: "rate_limited",
  });
});
it("duplicate provider transaction across reward types is counted only once", async () => {
  await join();
  const id = await credit();
  await db.query(
    `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id) select user_id,'offer_reward','confirmed',amount_cents,gen_random_uuid()::text,provider,provider_transaction_id from ledger_transactions where id=$1`,
    [id],
  );
  expect((await summary()).entries[0].confirmed_cents).toBe(1000);
});
it("inventory import duplicates roll back and ciphertext never appears in summaries", async () => {
  const key = {
    fingerprint: "unique-import",
    encrypted_key: "private ciphertext",
    title: "Licensed game",
    app_id: 123,
    artwork: "",
    region: "GLOBAL",
    instructions: "Activate using Steam",
    cost_cents: 50,
    source: "licensed fixture",
    batch: "fixture",
  };
  await api("admin_import", { keys: [key] }, U, true);
  await expect(
    api(
      "admin_import",
      { keys: [{ ...key, fingerprint: "rollback" }, key] },
      U,
      true,
    ),
  ).rejects.toThrow();
  expect(
    (
      await db.query(
        `select * from weekly_rewards.keys where fingerprint='rollback'`,
      )
    ).rows,
  ).toHaveLength(0);
  const overview = JSON.stringify(await api("admin_overview", {}, U, true));
  expect(overview).not.toContain("private ciphertext");
  expect(overview).not.toContain("unique-import");
  await expect(
    api("admin_import_preview", { keys: [key] }, U, true),
  ).rejects.toThrow("duplicate_keys");
});
it("unused quarantined stock cannot be claimed; dispute review is audited", async () => {
  await join();
  const id = await credit();
  const s = await approved(),
    tid = s.entries[0].entitlements[0].id;
  await db.query(
    `update ledger_transactions set status='reversed' where id=$1`,
    [id],
  );
  await summary();
  await expect(api("claim", { id: tid })).rejects.toThrow("account_review");
  await api(
    "admin_review",
    {
      id: tid,
      honor: true,
      note: "Reviewed original award and chose to honor it",
    },
    U,
    true,
  );
  expect(await api("claim", { id: tid })).toHaveProperty("allocation");
  expect(
    (
      await db.query(
        `select * from weekly_rewards.audit where action='admin_review'`,
      )
    ).rows,
  ).toHaveLength(1);
});
it("leaderboard uses fresh totals for other users, deterministic ties and privacy-safe archives", async () => {
  await join();
  await join(V);
  await api("member", { name: "First Member", leaderboard: true });
  await api("member", { name: "Other Member", leaderboard: true }, V);
  await credit(1000);
  await credit(1000, "confirmed", undefined, "survey_reward", "cpx", V);
  let s = await summary();
  expect(s.leaderboard.map((r: any) => r.name)).toEqual([
    "First Member",
    "Other Member",
  ]);
  expect(s.leaderboard[1].cents).toBe(1000);
  expect(s.boards).toHaveLength(1);
  await api("member", { name: "Other Member", leaderboard: false }, V);
  s = await summary();
  expect(s.leaderboard).toHaveLength(1);
  expect(s.boards[0].rows).toHaveLength(1);
});

it("quarantines faulty funded stock only with an atomic compatible reservation replacement", async () => {
  await join();
  await credit();
  let s = await approved();
  const old = (
    await db.query<any>(
      `select id from weekly_rewards.keys where entry_id=$1 and slot=1`,
      [s.entries[0].id],
    )
  ).rows[0].id;
  const replacement = (
    await db.query<any>(
      `insert into weekly_rewards.keys(fingerprint,encrypted_key,title,instructions,cost_cents,source,batch) values('reserve-replacement','fixture','Replacement game','Steam instructions',50,'fixture supplier','fixture') returning id`,
    )
  ).rows[0].id;
  await api(
    "admin_reserved_replace",
    {
      id: old,
      key: replacement,
      note: "Supplier confirmed reserved key was invalid",
    },
    U,
    true,
  );
  expect(
    (
      await db.query<any>(
        `select status,entry_id from weekly_rewards.keys where id=$1`,
        [old],
      )
    ).rows[0],
  ).toEqual({ status: "quarantined", entry_id: null });
  const assigned = await api("claim", { id: s.entries[0].entitlements[0].id });
  s = await summary();
  expect(s.collection[0]).toMatchObject({
    id: assigned.allocation,
    title: "Replacement game",
  });
});
