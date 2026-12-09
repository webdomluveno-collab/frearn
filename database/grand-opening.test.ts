import { readFileSync } from "node:fs";

import { resolve } from "node:path";

import { PGlite } from "@electric-sql/pglite";

import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";

const db = new PGlite();

const U = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  V = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";

const rules = {
  enabled: true,
  timezone: "Europe/Prague",
  milestone_cents: 500,
  user_cap: 1,
  capacity: 2,
  budget_cents: 1000,
  providers: ["cpx"],
  require_settlement: true,
  fulfillment: "manual",
  leaderboard: true,
  terms:
    "Synthetic fixture terms: verified period earnings, settlement and licensed stock required.",
};

const read = (s: string) =>
  readFileSync(resolve(__dirname, s), "utf8").replace(
    /\bnow\(\)/g,
    "public.test_now()",
  );

async function api(
  action: string,
  data: unknown = {},
  user: string | null = U,
  admin = true,
) {
  return (
    await db.query<{ r: any }>(
      "select weekly_rewards_api($1::uuid,$2,$3::jsonb,$4) r",
      [user, action, JSON.stringify(data), admin],
    )
  ).rows[0].r;
}

let intro: string, regular: string, backup: string;

async function key(fp: string) {
  return (
    await db.query<{ id: string }>(
      `insert into weekly_rewards.keys(fingerprint,encrypted_key,title,region,instructions,cost_cents,source,batch) values($1,'synthetic ciphertext','Synthetic game','GLOBAL','Synthetic local instructions',100,'test fixture','fixture') returning id`,
      [fp],
    )
  ).rows[0].id;
}

async function ready() {
  await api("admin_launch_fund", {
    period: intro,
    ids: [await key("i1"), await key("i2")],
  });
  await api("admin_launch_fund", {
    period: regular,
    ids: [await key("r1"), await key("r2"), await key("r3"), await key("r4")],
  });
  backup = await key("b1");
  await api("admin_launch_backups", { ids: [backup] });
  await api("admin_launch_approve", {
    confirmation: "APPROVE FUNDED GRAND OPENING",
  });
}

beforeAll(async () => {
  await db.exec(
    `create function public.test_now() returns timestamptz language sql stable as $$select coalesce(nullif(current_setting('test.clock',true),''),'2026-12-09T12:00Z')::timestamptz$$;`,
  );
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb,raw_app_meta_data jsonb,banned_until timestamptz);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`,
  );
  for (const file of [
    "schema.sql",
    "migrations/002_cpx_provider.sql",
    "migrations/004_fix_reversal_unique_index.sql",
    "migrations/021_weekly_rewards.sql",
    "migrations/022_grand_opening.sql",
  ])
    await db.exec(read(file));
  await db.query(
    `insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,'one@example.com',public.test_now(),'{"country":"CZ"}'),($2,'two@example.com',public.test_now(),'{"country":"CZ"}')`,
    [U, V],
  );
}, 30000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.exec(
    `set test.clock='2026-12-09T12:00Z'; truncate weekly_rewards.config,weekly_rewards.periods,weekly_rewards.members,weekly_rewards.audit,weekly_rewards.limits,weekly_rewards.goals,ledger_transactions,fraud_flags cascade;update weekly_rewards.control set paused_at=public.test_now();update auth.users set email=case when id='${U}' then 'one@example.com' else 'two@example.com' end,email_confirmed_at=public.test_now(),banned_until=null,raw_app_meta_data='{}';`,
  );
  await api("admin_launch_setup", {
    intro: rules,
    regular: { ...rules, milestone_cents: 1000, user_cap: 2 },
  });
  const l = (await db.query<any>("select * from weekly_rewards.launches"))
    .rows[0];
  intro = l.intro_id;
  regular = l.regular_id;
});

it("requires regular stock, protected replacement stock and replacement budget", async () => {
  await api("admin_launch_fund", {
    period: intro,
    ids: [await key("i1"), await key("i2")],
  });
  await expect(
    api("admin_launch_approve", {
      confirmation: "APPROVE FUNDED GRAND OPENING",
    }),
  ).rejects.toThrow("regular_not_funded");
  await api("admin_launch_fund", {
    period: regular,
    ids: [await key("r1"), await key("r2"), await key("r3"), await key("r4")],
  });
  await expect(
    api("admin_launch_approve", {
      confirmation: "APPROVE FUNDED GRAND OPENING",
    }),
  ).rejects.toThrow("replacement_stock_required");
  await api("admin_launch_backups", { ids: [await key("backup")] });
  await db.query(
    `update weekly_rewards.periods set settings=jsonb_set(settings,'{budget_cents}','200') where id=$1`,
    [intro],
  );
  await expect(
    api("admin_launch_approve", {
      confirmation: "APPROVE FUNDED GRAND OPENING",
    }),
  ).rejects.toThrow("replacement_budget_required");
});

it("Friday, Sunday and Monday boundaries are authoritative, exclusive and idempotent", async () => {
  await ready();
  for (const [time, id] of [
    ["2026-12-10T23:59:59+01", null],
    ["2026-12-11T00:00+01", intro],
    ["2026-12-13T23:59:59+01", intro],
    ["2026-12-14T00:00+01", regular],
    ["2026-12-20T23:59:59+01", regular],
  ]) {
    expect(
      (await db.query<any>("select weekly_rewards.period_at($1) id", [time]))
        .rows[0].id,
    ).toBe(id);
  }
  expect(
    (
      await db.query<any>("select weekly_rewards.period_at($1) id", [
        "2026-12-14T00:00+01",
      ])
    ).rows[0].id,
  ).toBe(regular);
  const ps = (
    await db.query<any>(
      "select settings from weekly_rewards.periods order by starts_at",
    )
  ).rows;
  expect(
    ps.map((p) => [p.settings.milestone_cents, p.settings.user_cap]),
  ).toEqual([
    [500, 1],
    [1000, 2],
  ]);
  expect(
    (await db.query("select * from weekly_rewards.periods")).rows,
  ).toHaveLength(2);
});

it("never enrolls before Friday and publishes only accurate funded places", async () => {
  await ready();
  expect(await api("public", {}, null)).toMatchObject({
    phase: "upcoming",
    seats: 2,
    regularSeats: 2,
    regularCap: 2,
  });
  await expect(api("join", { terms: rules.terms }, U, false)).rejects.toThrow(
    "campaign_paused",
  );
  const b = (
    await db.query<any>(
      "select status,period_id from weekly_rewards.keys where id=$1",
      [backup],
    )
  ).rows[0];
  expect(b).toEqual({ status: "reserved", period_id: null });
});

it("500 cents grants exactly one intro gift; late confirmation, Monday history and repeated claims preserve cash", async () => {
  await ready();
  const eid = (
    await db.query<any>(
      `insert into weekly_rewards.entries(user_id,period_id,country) values($1,$2,'CZ') returning id`,
      [U, intro],
    )
  ).rows[0].id;
  await db.query(
    `update weekly_rewards.keys set entry_id=$1,slot=1 where fingerprint='i1'`,
    [eid],
  );
  const credit = async (c: number, when: string, status = "confirmed") =>
    (
      await db.query<any>(
        `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at) values($1,'survey_reward',$2,$3,gen_random_uuid()::text,'cpx',gen_random_uuid()::text,$4) returning id`,
        [U, status, c, when],
      )
    ).rows[0].id;
  await credit(499, "2026-12-11T00:00+01");
  await credit(50000, "2026-12-10T23:59:59+01");
  await credit(50000, "2026-12-14T00:00+01");
  await api("summary", {}, U, false);
  expect(
    (await db.query("select * from weekly_rewards.entitlements")).rows,
  ).toHaveLength(0);
  const tid = await credit(1, "2026-12-13T23:59:59+01", "pending");
  await api("summary", {}, U, false);
  expect(
    (await db.query("select * from weekly_rewards.entitlements")).rows,
  ).toHaveLength(0);
  await db.query(
    `update ledger_transactions set status='confirmed' where id=$1`,
    [tid],
  );
  await credit(10000, "2026-12-12T12:00+01");
  let s = await api("summary", {}, U, false);
  expect(s.entries[0].confirmed_cents).toBe(10500);
  expect(s.entries[0].entitlements).toHaveLength(1);
  const before = (
    await db.query("select * from ledger_transactions order by id")
  ).rows;
  await api("admin_reconcile", {
    entry: eid,
    cents: 10500,
    note: "Synthetic settlement verified",
  });
  const entitlement = s.entries[0].entitlements[0].id;
  expect(await api("claim", { id: entitlement }, U, false)).toEqual(
    await api("claim", { id: entitlement }, U, false),
  );
  expect(
    (await db.query("select * from weekly_rewards.allocations")).rows,
  ).toHaveLength(1);
  expect(
    (await db.query("select * from ledger_transactions order by id")).rows,
  ).toEqual(before);
});

it("rolls back bulk funding on duplicate IDs or insufficient budget", async () => {
  const k = await key("dup");
  await expect(
    api("admin_launch_fund", { period: intro, ids: [k, k] }),
  ).rejects.toThrow("key_unavailable");
  expect(
    (
      await db.query<any>(
        "select status from weekly_rewards.keys where id=$1",
        [k],
      )
    ).rows[0].status,
  ).toBe("available");
  await db.query(
    `update weekly_rewards.periods set settings=jsonb_set(settings,'{budget_cents}','0') where id=$1`,
    [intro],
  );
  await expect(
    api("admin_launch_fund", { period: intro, ids: [k] }),
  ).rejects.toThrow("budget_exceeded");
});

it("real Friday enrollment is idempotent and Monday resets only current progress", async () => {
  await ready();
  await db.exec(`set test.clock='2026-12-10T23:00Z'`);
  const first = await api("join", { terms: rules.terms }, U, false);
  expect(first.entries).toHaveLength(1);
  expect(
    (await api("join", { terms: rules.terms }, U, false)).entries,
  ).toHaveLength(1);
  expect((await api("public", {}, null)).phase).toBe("active");
  await db.query(
    `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at) values($1,'survey_reward','pending',500,'late','cpx','late','2026-12-13T21:00Z')`,
    [U],
  );
  await db.exec(`set test.clock='2026-12-13T23:00Z'`);
  const monday = await api("join", { terms: rules.terms }, U, false);
  expect(monday.period.id).toBe(regular);
  expect(monday.period.settings.milestone_cents).toBe(1000);
  expect(monday.entries).toHaveLength(2);
  await db.exec(
    `update ledger_transactions set status='confirmed' where idempotency_key='late'`,
  );
  const result = await api("summary", {}, U, false);
  expect(result.entries.find((e: any) => e.period_id === intro)).toMatchObject({
    confirmed_cents: 500,
    entitlements: [{ milestone: 1 }],
  });
  expect(
    result.entries.find((e: any) => e.period_id === regular),
  ).toMatchObject({ confirmed_cents: 0, entitlements: [] });
  expect(result.launch).toBeNull();
});

it("unapproved configuration cannot silently activate on Friday or Monday", async () => {
  await db.exec(
    `update weekly_rewards.control set paused_at=null;set test.clock='2026-12-13T23:00Z'`,
  );
  expect(
    (await db.query<any>("select weekly_rewards.current_period() id")).rows[0]
      .id,
  ).toBeNull();
  expect(await api("public", {}, null)).toBeNull();
  await expect(api("join", { terms: rules.terms }, U, false)).rejects.toThrow(
    "campaign_paused",
  );
});

it("protected backup cannot be disabled or used twice, and substitutes a reported key atomically", async () => {
  await ready();
  await expect(
    api("admin_key", { id: backup, status: "available" }),
  ).rejects.toThrow("protected_replacement_stock");
  await db.exec(`set test.clock='2026-12-10T23:00Z'`);
  const s = await api("join", { terms: rules.terms }, U, false),
    entry = s.entries[0].id;
  await db.query(
    `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at) values($1,'survey_reward','confirmed',500,'reward','cpx','reward',public.test_now())`,
    [U],
  );
  const claimable = await api("summary", {}, U, false);
  await api("admin_reconcile", {
    entry,
    cents: 500,
    note: "Synthetic statement verified",
  });
  const a = await api(
    "claim",
    { id: claimable.entries[0].entitlements[0].id },
    U,
    false,
  );
  await api(
    "report",
    { id: a.allocation, note: "Synthetic invalid key evidence" },
    U,
    false,
  );
  await api("admin_replace", {
    allocation: a.allocation,
    key: backup,
    note: "Synthetic supplier replacement evidence",
  });
  expect(
    (
      await db.query<any>(
        "select used_at from weekly_rewards.launch_replacements",
      )
    ).rows[0].used_at,
  ).not.toBeNull();
  expect((await api("summary", {}, U, false)).collection).toHaveLength(2);
  await expect(
    api("admin_replace", {
      allocation: a.allocation,
      key: backup,
      note: "Synthetic repeated replacement",
    }),
  ).rejects.toThrow("report_required");
});
it("requires explicit funded approval and cannot seed or advertise by migration alone", async () => {
  expect(await api("public", {}, null)).toBeNull();
  await expect(
    api("admin_launch_approve", {
      confirmation: "APPROVE FUNDED GRAND OPENING",
    }),
  ).rejects.toThrow("intro_not_funded");
  expect(
    (await db.query("select * from weekly_rewards.keys")).rows,
  ).toHaveLength(0);
});
it("denies end-user launch administration, direct inventory and old facade access", async () => {
  await expect(
    api("admin_launch_backups", { ids: [] }, U, false),
  ).rejects.toThrow("not_authorized");
  await db.exec("set role authenticated");
  try {
    for (const sql of [
      "select * from weekly_rewards.launches",
      "select * from weekly_rewards.launch_replacements",
      `select weekly_rewards.api_v1('${U}','admin_overview','{}',true)`,
    ])
      await expect(db.query(sql)).rejects.toThrow();
  } finally {
    await db.exec("reset role");
  }
});
it("missing approval phrase is rejected with SQL NULL semantics", async () => {
  await ready();
  await expect(api("admin_launch_approve", {})).rejects.toThrow(
    "explicit_approval_required",
  );
});
