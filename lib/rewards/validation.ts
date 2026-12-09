import { z } from "zod";
const note = z
  .string()
  .trim()
  .min(10)
  .max(1000)
  .transform((value) =>
    value.replace(
      /\b[A-Z0-9]{5}(?:-[A-Z0-9]{5}){2,4}\b/gi,
      "[private activation key removed]",
    ),
  );
const uuid = z.string().uuid();
const cents = z.number().int().min(0).max(100000000);
const safeUrl = z
  .string()
  .max(400)
  .refine(
    (v) =>
      !v ||
      /^https:\/\/(?:shared\.fastly\.steamstatic\.com|cdn\.akamai\.steamstatic\.com|store\.steamstatic\.com)\/[A-Za-z0-9/_.?=&%-]+$/.test(
        v,
      ),
    "Use approved Steam CDN artwork",
  );
export const rulesSchema = z
  .object({
    fulfillment_model: z.literal("flexible").optional(),
    enabled: z.boolean(),
    timezone: z.string().min(1).max(80),
    milestone_cents: cents.min(100).max(1000000),
    user_cap: z.number().int().min(1).max(20),
    capacity: z.number().int().min(1).max(10000),
    budget_cents: cents,
    providers: z
      .array(
        z.enum(["cpx", "timewall", "theoremreach", "offerwallgg", "moneyrain"]),
      )
      .min(1)
      .max(5),
    require_settlement: z.boolean(),
    fulfillment: z.enum(["manual", "automatic"]),
    leaderboard: z.boolean(),
    terms: z.string().min(40).max(4000),
  })
  .strict();
export const keySchema = z
  .object({
    key: z.string().min(17).max(29),
    title: z.string().trim().min(1).max(160),
    app_id: z.number().int().positive().nullable(),
    artwork: safeUrl,
    region: z.string().regex(/^(GLOBAL|[A-Z]{2})$/),
    instructions: z.string().min(10).max(1000),
    cost_cents: cents.max(1000000),
    source: z.string().min(3).max(200),
    batch: z.string().min(1).max(100),
  })
  .strict();
export const userAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join"), terms: z.string().max(4000) }),
  z.object({ action: z.literal("claim"), id: uuid }),
  z.object({ action: z.literal("reveal"), id: uuid }),
  z.object({
    action: z.literal("report"),
    id: uuid,
    note,
  }),
  z.object({
    action: z.literal("member"),
    name: z.string().regex(/^[A-Za-z0-9 _-]{3,24}$/),
    leaderboard: z.boolean(),
  }),
  z.object({
    action: z.literal("goal"),
    name: z.string().trim().min(1).max(60),
    target: cents.min(100).max(10000000),
    icon: z.enum(["game", "gift", "wallet", "leaf"]),
  }),
  z.object({ action: z.literal("archive_goal"), id: uuid }),
]);
export const adminAction = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("admin_flex_prepare_week"),
      week: z.string().datetime({ offset: true }),
    })
    .strict(),
  z
    .object({
      action: z.literal("admin_flex_funding"),
      period: uuid,
      budget_cents: cents.min(1),
      unit_cost_cents: cents.min(1).max(1000000),
    })
    .strict(),
  z
    .object({
      action: z.literal("admin_flex_pause"),
      period: uuid,
      paused: z.boolean(),
    })
    .strict(),
  z.object({
    action: z.literal("admin_launch_setup"),
    intro: rulesSchema,
    regular: rulesSchema,
  }),
  z.object({
    action: z.literal("admin_launch_fund"),
    period: uuid,
    ids: z.array(uuid).min(1).max(200),
  }),
  z.object({
    action: z.literal("admin_launch_backups"),
    ids: z.array(uuid).min(1).max(200),
  }),
  z.object({
    action: z.literal("admin_launch_approve"),
    confirmation: z.literal("APPROVE FUNDED GRAND OPENING"),
  }),
  z.object({
    action: z.literal("admin_reserved_replace"),
    id: uuid,
    key: uuid,
    note,
  }),
  z.object({
    action: z.literal("admin_config"),
    settings: rulesSchema,
    effective_at: z.string().datetime({ offset: true }),
  }),
  z.object({ action: z.literal("admin_pause") }),
  z.object({ action: z.literal("admin_resume") }),
  z.object({
    action: z.literal("admin_import"),
    keys: z.array(keySchema).min(1).max(200),
    preview: z.boolean(),
  }),
  z.object({
    action: z.literal("admin_fund"),
    week: z.string().datetime({ offset: true }),
    ids: z.array(uuid).min(1).max(200),
  }),
  z.object({
    action: z.literal("admin_reconcile"),
    entry: uuid,
    cents,
    note,
  }),
  z.object({
    action: z.literal("admin_review"),
    id: uuid,
    honor: z.boolean(),
    note,
  }),
  z.object({
    action: z.literal("admin_key"),
    id: uuid,
    status: z.enum(["available", "disabled", "quarantined"]),
  }),
  z.object({
    action: z.literal("admin_exclude"),
    user: uuid,
    excluded: z.boolean(),
  }),
  z.object({
    action: z.literal("admin_replace"),
    allocation: uuid,
    key: uuid,
    note,
  }),
]);
/** RFC4180 fields including quoted commas/newlines. Reject duplicate/missing columns. */
export function parseKeyCsv(text: string) {
  if (text.length > 100000) throw new Error("CSV too large");
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("Unclosed quote");
  row.push(field);
  if (row.some(Boolean)) rows.push(row);
  const header = rows.shift()?.map((v) => v.trim());
  if (
    !header ||
    new Set(header).size !== header.length ||
    !header.includes("key")
  )
    throw new Error("Invalid header");
  return rows.map((fields) => {
    if (fields.length !== header.length)
      throw new Error("Invalid column count");
    const r = Object.fromEntries(header.map((h, i) => [h, fields[i]]));
    return keySchema.parse({
      ...r,
      app_id: r.app_id ? Number(r.app_id) : null,
      cost_cents: Number(r.cost_cents),
    });
  });
}
