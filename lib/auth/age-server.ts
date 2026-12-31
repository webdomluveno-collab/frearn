import "server-only";
import { getSupabaseAdmin, type SessionUser } from "@/lib/auth/server";
import { AGE_POLICY_VERSION } from "@/lib/auth/age-policy";

/** Staged rollout. Enable only after the age table migration succeeds. */
export function ageConfirmationRequired() {
  return process.env.AGE_CONFIRMATION_REQUIRED === "true";
}

/** Returns the stored declaration from the trusted database, never a JWT
 * user_metadata claim. Fail closed for launching earning opportunities;
 * neither login nor the wallet uses this gate. */
export async function ageEligibility(user: SessionUser | null): Promise<"allowed" | "confirmation_required" | "unavailable"> {
  if (!ageConfirmationRequired()) return "allowed";
  if (!user) return "confirmation_required";
  try {
    const { data, error } = await getSupabaseAdmin().from("member_age_attestations")
      .select("user_id").eq("user_id", user.id).eq("policy_version", AGE_POLICY_VERSION).maybeSingle();
    if (error) return "unavailable";
    return data ? "allowed" : "confirmation_required";
  } catch {
    return "unavailable";
  }
}

/** Idempotently persist the affirmative declaration of the authenticated
 * account. Inputs other than the session identity never select a user. */
export async function recordAgeConfirmation(user: SessionUser): Promise<boolean> {
  try {
    const { error } = await getSupabaseAdmin().from("member_age_attestations").upsert({
      user_id: user.id,
      policy_version: AGE_POLICY_VERSION,
      source: "earn_confirmation",
    }, { onConflict: "user_id,policy_version", ignoreDuplicates: true });
    return !error;
  } catch {
    return false;
  }
}

/** All provider launch routes use this before minting an opportunity URL. */
export async function providerAgeDenial(user: SessionUser): Promise<Response | null> {
  const eligibility = await ageEligibility(user);
  if (eligibility === "allowed") return null;
  return Response.json({ error: eligibility === "confirmation_required" ? "age_confirmation_required" : "eligibility_unavailable" }, {
    status: eligibility === "confirmation_required" ? 403 : 503,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
