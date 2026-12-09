import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
const db = new PGlite();
const U = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  V = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";
const rules = {
  fulfillment_model: "flexible",
  enabled: true,
  timezone: "Europe/Prague",
  milestone_cents: 500,
  user_cap: 1,
  capacity: 1,
  budget_cents: 0,
  providers: ["cpx"],
  require_settlement: true,
  fulfillment: "manual",
  leaderboard: false,
  terms:
    "Synthetic flexible terms. Eligible rewards require verification and may take additional time when compatible games need replenishing. Earned gifts never expire.",
};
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
let intro: string, regular: string;
async function key(fp: string, region = "GLOBAL", cost = 100) {
  return (
    await db.query<{ id: string }>(
      `insert into weekly_rewards.keys(fingerprint,encrypted_key,title,region,instructions,cost_cents,source,batch) values($1,'NOT_REAL_KEY',$1,$2,'Synthetic fixture only',$3,'synthetic','test') returning id`,
      [fp, region, cost],
    )
  ).rows[0].id;
}
async function fund(period = intro, budget = 10000) {
  return api("admin_flex_funding", {
    period,
    budget_cents: budget,
    unit_cost_cents: 100,
  });
}
async function ready(budget = 10000) {
  await fund(intro, budget);
  await fund(regular, Math.max(400, budget));
  await key("initial");
  await api("admin_launch_approve", {
    confirmation: "APPROVE FUNDED GRAND OPENING",
  });
  await db.exec(
    "set test.clock='2026-12-11T12:00Z'; delete from weekly_rewards.keys where fingerprint='initial';",
  );
}
async function join(user = U) {
  return api("join", { terms: rules.terms }, user, false);
}
async function earn(
  user = U,
  amount = 500,
  status = "confirmed",
  when = "2026-12-11T12:00Z",
) {
  await db.query(
    `insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at) values($1,'survey_reward',$2,$3,gen_random_uuid()::text,'cpx',gen_random_uuid()::text,$4)`,
    [user, status, amount, when],
  );
  return api("summary", {}, user, false);
}
async function approve(user = U) {
  const s = await api("summary", {}, user, false);
  await api("admin_reconcile", {
    entry: s.entries[0].id,
    cents: s.entries[0].confirmed_cents,
    note: "Synthetic approved supplier statement",
  });
  return api("summary", {}, user, false);
}
beforeAll(async () => {
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb,raw_app_meta_data jsonb,banned_until timestamptz);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; create function public.test_now() returns timestamptz language sql stable as $$select coalesce(nullif(current_setting('test.clock',true),''),'2026-12-09T12:00Z')::timestamptz$$;`,
  );
  for (const f of [
    "schema.sql",
    "migrations/002_cpx_provider.sql",
    "migrations/004_fix_reversal_unique_index.sql",
    "migrations/021_weekly_rewards.sql",
    "migrations/022_grand_opening.sql",
    "migrations/024_flexible_fulfillment.sql",
  ])
    await db.exec(
      readFileSync(resolve(__dirname, f), "utf8").replace(
        /\bnow\(\)/g,
        "public.test_now()",
      ),
    );
  await db.query(
    `insert into auth.users(id,email,raw_user_meta_data) values($1,'one@example.invalid','{"country":"CZ"}'),($2,'two@example.invalid','{"country":"US"}')`,
    [U, V],
  );
}, 30000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec(
    `set test.clock='2026-12-09T12:00Z'; truncate weekly_rewards.config,weekly_rewards.periods,weekly_rewards.members,weekly_rewards.audit,weekly_rewards.limits,weekly_rewards.goals,ledger_transactions,fraud_flags cascade;update weekly_rewards.control set paused_at=public.test_now();`,
  );
  await api("admin_launch_setup", {
    intro: rules,
    regular: { ...rules, milestone_cents: 1000, user_cap: 4 },
  });
  const l = (await db.query<any>("select * from weekly_rewards.launches"))
    .rows[0];
  intro = l.intro_id;
  regular = l.regular_id;
});
it("does not activate or advertise without independently verified funding, initial inventory and explicit approval", async () => {
  expect(await api("public", {}, null)).toBeNull();
  await expect(
    api("admin_launch_approve", {
      confirmation: "APPROVE FUNDED GRAND OPENING",
    }),
  ).rejects.toThrow("verified_funding_required");
  await fund();
  await fund(regular);
  await expect(
    api("admin_launch_approve", {
      confirmation: "APPROVE FUNDED GRAND OPENING",
    }),
  ).rejects.toThrow("verified_initial_inventory_required");
  await key("one");
  await expect(api("admin_launch_approve", {})).rejects.toThrow(
    "explicit_approval_required",
  );
});
it("enrolls without keys or fixed participant capacity; underwriting and joins are idempotent and private", async () => {
  await ready();
  await join();
  const s = await join(V);
  await join();
  expect(
    (await db.query("select * from weekly_rewards.keys")).rows,
  ).toHaveLength(0);
  expect(
    (await db.query("select * from weekly_rewards.entries")).rows,
  ).toHaveLength(2); // legacy capacity is ONE
  expect(
    (
      await db.query<any>(
        "select committed_cents from weekly_rewards.flex_funding where period_id=$1",
        [intro],
      )
    ).rows[0].committed_cents,
  ).toBe(200);
  expect(s.period).not.toHaveProperty("seats");
  expect(s.period.settings).not.toHaveProperty("capacity");
  expect(s.entries[0].settings).not.toHaveProperty("budget_cents");
  const promo = await api("public", {}, null);
  expect(promo).not.toHaveProperty("seats");
  expect(promo).not.toHaveProperty("regularSeats");
});
it("budget exhaustion pauses new commitments; top ups resume without restart and do not cancel earned rewards", async () => {
  await ready(100);
  await join();
  await expect(join(V)).rejects.toThrow("campaign_paused");
  await earn();
  await approve();
  await api("admin_flex_pause", { period: intro, paused: true });
  expect(
    (await api("summary", {}, U, false)).entries[0].entitlements,
  ).toHaveLength(1);
  await expect(fund(intro, 99)).rejects.toThrow();
  await fund(intro, 1000);
  await expect(join(V)).rejects.toThrow("campaign_paused");
  await api("admin_flex_pause", { period: intro, paused: false });
  await join(V);
  await key("new");
  const s = await api("summary", {}, U, false);
  expect(s.entries[0].entitlements[0].stock).toBe(true);
});
it("keeps pending entitlements through Monday and emergency pause; verification + replenishment enables a single claim", async () => {
  await ready();
  await join();
  await earn(U, 500, "pending", "2026-12-13T21:00Z");
  await db.exec("set test.clock='2026-12-13T22:00Z'");
  await api("admin_pause");
  await db.exec(
    "set test.clock='2026-12-14T12:00Z';update ledger_transactions set status='confirmed';",
  );
  const s = await api("summary", {}, U, false);
  expect(s.entries[0].entitlements).toHaveLength(1);
  const id = s.entries[0].entitlements[0].id;
  await expect(api("claim", { id }, U, false)).rejects.toThrow(
    "awaiting_reconciliation",
  );
  await approve();
  await expect(api("claim", { id }, U, false)).rejects.toThrow(
    "awaiting_stock",
  );
  await key("late");
  await api("summary", {}, U, false);
  const ledger = (
    await db.query("select * from ledger_transactions order by id")
  ).rows;
  const a = await api("claim", { id }, U, false);
  expect(await api("claim", { id }, U, false)).toEqual(a);
  expect(
    (await db.query("select * from ledger_transactions order by id")).rows,
  ).toEqual(ledger);
  await expect(api("reveal", { id: a.allocation }, V, false)).rejects.toThrow(
    "not_found",
  );
});
it("matches FIFO among financially approved compatible entitlements rather than claim racing", async () => {
  await ready();
  await join();
  await join(V);
  await earn();
  await db.exec("set test.clock='2026-12-11T12:01Z'");
  await earn(V);
  await approve();
  await approve(V);
  await key("cz", "CZ");
  await key("global");
  const v = await api("summary", {}, V, false),
    u = await api("summary", {}, U, false);
  expect(u.entries[0].entitlements[0].stock).toBe(true);
  expect(v.entries[0].entitlements[0].stock).toBe(true);
  expect(
    (
      await db.query<any>(
        "select k.region,e.user_id from weekly_rewards.keys k join weekly_rewards.entries e on e.id=k.entry_id order by k.region",
      )
    ).rows,
  ).toEqual([
    { region: "CZ", user_id: U },
    { region: "GLOBAL", user_id: V },
  ]);
});
it("does not reserve unearned or unverified rewards and never exceeds approved liability on expensive stock", async () => {
  await ready(100);
  await join();
  await earn();
  await key("expensive", "GLOBAL", 200);
  expect(
    (await api("summary", {}, U, false)).entries[0].entitlements[0].stock,
  ).toBe(false);
  await approve();
  expect(
    (await api("summary", {}, U, false)).entries[0].entitlements[0].stock,
  ).toBe(false);
  await fund(intro, 200);
  expect(
    (await api("summary", {}, U, false)).entries[0].entitlements[0].stock,
  ).toBe(true);
  expect(
    (
      await db.query<any>(
        "select committed_cents from weekly_rewards.flex_funding where period_id=$1",
        [intro],
      )
    ).rows[0].committed_cents,
  ).toBe(200);
});
it("reports 100 entitlements and 20 compatible games as 80 additional keys, with estimated cost and liability", async () => {
  await ready();
  await db.exec(`insert into auth.users(id,email,raw_user_meta_data) select gen_random_uuid(),'synthetic-'||n||'@example.invalid','{"country":"CZ"}' from generate_series(1,100)n;
 insert into weekly_rewards.entries(user_id,period_id,country,confirmed_cents) select id,'${intro}','CZ',500 from public.profiles where id not in('${U}','${V}');
 insert into weekly_rewards.flex_commitments select id,100,1 from weekly_rewards.entries;
 insert into weekly_rewards.entitlements(entry_id,milestone) select id,1 from weekly_rewards.entries;
 insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at) select user_id,'survey_reward','confirmed',500,id::text,'cpx',id::text,'2026-12-11T12:00Z' from weekly_rewards.entries;
 update weekly_rewards.flex_funding set committed_cents=10000 where period_id='${intro}';`);
  for (let n = 0; n < 20; n++) await key("stock-" + n);
  // No approval yet: stock remains shared. Underwriting was synthetic fixture setup.
  const s = await api("admin_overview");
  const f = s.flexible.find((f: any) => f.period_id === intro);
  expect(f).toMatchObject({
    participants: 100,
    entitlements: 100,
    outstanding: 100,
    available_keys: 20,
    additional_keys: 80,
    outstanding_liability_cents: 10000,
  });
});
it("enforces closed RLS and service-only facade access on all new tables and helper functions", async () => {
  await expect(
    api(
      "admin_flex_funding",
      { period: intro, budget_cents: 1000, unit_cost_cents: 100 },
      U,
      false,
    ),
  ).rejects.toThrow("not_authorized");
  for (const role of ["anon", "authenticated", "service_role"]) {
    const s = (
      await db.query<any>(
        `select has_function_privilege($1,'weekly_rewards.api_v2(uuid,text,jsonb,boolean)','execute') allowed`,
        [role],
      )
    ).rows[0];
    expect(s.allowed).toBe(false);
  }
  await db.exec("set role authenticated");
  try {
    await expect(
      db.query("select * from weekly_rewards.flex_funding"),
    ).rejects.toThrow();
    await expect(
      db.query("select weekly_rewards.flex_match()"),
    ).rejects.toThrow();
  } finally {
    await db.exec("reset role");
  }
});
it("transitions at Monday Prague midnight to $10 and preserves the weekend entitlement", async () => {
  await ready();
  await join();
  await earn(U, 500, "confirmed", "2026-12-13T21:59Z");
  await db.exec("set test.clock='2026-12-13T22:59:59Z'");
  expect((await api("summary", {}, U, false)).period.id).toBe(intro);
  await db.exec("set test.clock='2026-12-13T23:00:00Z'");
  const s = await join();
  expect(s.period.id).toBe(regular);
  expect(s.period.settings.milestone_cents).toBe(1000);
  await earn(U, 999, "confirmed", "2026-12-13T23:00Z");
  expect(
    (await api("summary", {}, U, false)).entries.find(
      (e: any) => e.period_id === regular,
    ).entitlements,
  ).toHaveLength(0);
  await earn(U, 1001, "confirmed", "2026-12-14T01:00Z");
  const f = await api("summary", {}, U, false);
  expect(
    f.entries.find((e: any) => e.period_id === regular).entitlements,
  ).toHaveLength(2);
  expect(
    f.entries.find((e: any) => e.period_id === intro).entitlements,
  ).toHaveLength(1);
  await api("admin_flex_prepare_week", { week: "2026-12-21T00:00:00+01:00" });
  await api("admin_flex_prepare_week", { week: "2026-12-21T00:00:00+01:00" });
  expect(
    (await db.query("select * from weekly_rewards.periods")).rows,
  ).toHaveLength(3);
});
it("reserves replacement cost from liability headroom and rolls back failed replacement attempts", async () => {
  await ready(100);
  await join();
  await earn();
  await approve();
  await key("original");
  await api("summary", {}, U, false);
  const id = (await api("summary", {}, U, false)).entries[0].entitlements[0].id;
  const a = await api("claim", { id }, U, false);
  await api(
    "report",
    { id: a.allocation, note: "Synthetic unusable activation evidence" },
    U,
    false,
  );
  const replacement = await key("replacement");
  await expect(
    api("admin_replace", {
      allocation: a.allocation,
      key: replacement,
      note: "Synthetic supplier resolution",
    }),
  ).rejects.toThrow();
  expect(
    (
      await db.query<any>(
        "select status from weekly_rewards.keys where id=$1",
        [replacement],
      )
    ).rows[0].status,
  ).toBe("available");
  await fund(intro, 200);
  await api("admin_replace", {
    allocation: a.allocation,
    key: replacement,
    note: "Synthetic supplier resolution",
  });
  expect(
    (
      await db.query<any>(
        "select committed_cents from weekly_rewards.flex_funding where period_id=$1",
        [intro],
      )
    ).rows[0].committed_cents,
  ).toBe(200);
  await expect(
    api("admin_replace", {
      allocation: a.allocation,
      key: replacement,
      note: "Synthetic repeated resolution",
    }),
  ).rejects.toThrow();
  expect(
    (
      await db.query<any>(
        "select committed_cents from weekly_rewards.flex_funding where period_id=$1",
        [intro],
      )
    ).rows[0].committed_cents,
  ).toBe(200);
});
it("does not count the same GLOBAL key twice across regions or periods", async () => {
  await ready();
  await join();
  await join(V);
  await earn();
  await earn(V);
  await key("global-only");
  await key("incompatible", "DE");
  const s = await api("admin_overview");
  expect(s.fulfillment).toMatchObject({
    outstanding: 2,
    available_keys: 2,
    additional_keys: 1,
    replenishment_cost_cents: 100,
  });
});
it("prevents legacy calendar funding from taking flexible shared inventory", async () => {
  await ready();
  const id = await key("shared");
  await expect(
    api("admin_launch_fund", { period: intro, ids: [id] }),
  ).rejects.toThrow("use_shared_inventory");
  await expect(
    api("admin_fund", { week: "2026-12-14T00:00:00+01:00", ids: [id] }),
  ).rejects.toThrow("use_shared_inventory");
  expect(
    (
      await db.query<any>(
        "select status from weekly_rewards.keys where id=$1",
        [id],
      )
    ).rows[0].status,
  ).toBe("available");
});
