"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getSessionUser, getSupabaseAdmin, isAdminEmail } from "@/lib/auth/server";
import { oiiiPilotReleaseTarget, oiiiReleaseEnabled, oiiiReviewReady } from "@/lib/providers/oiii/server";
import { oiiiTransactionId, oiiiUnits } from "@/lib/providers/oiii/transport";

export async function resolveOiii(form: FormData) {
  const host = (await headers()).get("host");
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email) || !oiiiReviewReady(host)) notFound();
  const tx = form.get("transaction");
  const decision = form.get("decision");
  if (typeof tx !== "string" || !oiiiTransactionId.test(tx) ||
      (decision !== "approve" && decision !== "reject" && decision !== "reverse"))
    redirect("/admin/oiii?result=invalid");
  const amount = form.get("amount");
  const units = typeof amount === "string" ? oiiiUnits(amount.trim()) : null;
  const db = getSupabaseAdmin();
  if (decision !== "reject") {
    if (!units || form.get("verified") !== "yes") redirect("/admin/oiii?result=not_reconciled");
    if (!oiiiReleaseEnabled(host)) {
      const review = await db.from("oiii_reviews").select("external_uid,gross_units").eq("trans_id", tx).maybeSingle();
      if (review.error || !review.data || String(review.data.gross_units) !== units)
        redirect("/admin/oiii?result=not_reconciled");
      const seat = await db.from("oiii_limited_access").select("external_uid").eq("external_uid", review.data.external_uid).maybeSingle();
      if (seat.error || !seat.data) {
        const pilot = oiiiPilotReleaseTarget(host);
        if (!pilot || decision !== "approve" || pilot.amounts.get(tx) !== units) redirect("/admin/oiii?result=not_reconciled");
        const identity = await db.from("oiii_identities").select("external_uid").eq("user_id", pilot.userId).maybeSingle();
        if (identity.error || !identity.data?.external_uid || review.data.external_uid !== identity.data.external_uid)
          redirect("/admin/oiii?result=not_reconciled");
      }
    }
  }
  const { data, error } = await db.rpc("resolve_oiii_review", {
    p_trans_id: tx, p_decision: decision, p_reviewer: user.id, p_confirmed_units: units,
  });
  const result = !error && typeof data === "string" && /^[a-z_]{1,32}$/.test(data) ? data : "unavailable";
  revalidatePath("/admin/oiii");
  redirect("/admin/oiii?result=" + result);
}
