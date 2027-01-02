import "server-only";
import { getSessionUser, getSupabaseAdmin } from "@/lib/auth/server";
import { siteConfig } from "@/config/site";
import { isReferralProgramEnabled, parseReferralCode } from "./policy";

export async function isReferralAttributionEnabled(): Promise<boolean> {
  if (!isReferralProgramEnabled()) return false;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("referral_program_settings")
      .select("attribution_enabled")
      .eq("singleton", true)
      .maybeSingle();
    return !error && data?.attribution_enabled === true;
  } catch {
    // No migration / DB failure must never allow an invite or claim by default.
    return false;
  }
}

/** Server validates both gates before exposing an untrusted referral hint to signup. */
export async function getSignupReferralCode(value: unknown): Promise<string | null> {
  const code = parseReferralCode(value);
  if (!code || !await isReferralAttributionEnabled()) return null;
  // Validate format and toggles only; the insert trigger validates ownership.
  // Never expose whether another account exists, or its ID.
  return code;
}

export type ReferralOverview =
  | { enabled: false }
  | { enabled: true; inviteLink: string; registrations: number };

/**
 * Trusted session only; no client-supplied ID or direct table access.
 * Until approved, no financial progress is synthesized from provider/ledger totals.
 */
export async function getReferralOverview(): Promise<ReferralOverview> {
  if (!await isReferralAttributionEnabled()) return { enabled: false };
  const user = await getSessionUser();
  if (!user) return { enabled: false };
  const db = getSupabaseAdmin();
  const { data, error } = await db.rpc("get_or_create_referral_code", { p_user_id: user.id });
  if (error) throw new Error("Referral code unavailable");
  const code = parseReferralCode(data);
  if (!code) return { enabled: false };
  const { count, error: countError } = await db.from("referral_attributions")
    .select("inviter_user_id", { count: "exact", head: true })
    .eq("inviter_user_id", user.id);
  if (countError || count === null) throw new Error("Referral count unavailable");
  const inviteLink = new URL("/register", siteConfig.url);
  inviteLink.searchParams.set("ref", code);
  return { enabled: true, inviteLink: inviteLink.toString(), registrations: count };
}
