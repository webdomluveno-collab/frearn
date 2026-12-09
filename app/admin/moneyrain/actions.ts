"use server";

import { headers } from "next/headers";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getSessionUser, getSupabaseAdmin, isAdminEmail } from "@/lib/auth/server";
import { canReleaseMoneyRain, moneyRainReviewReady } from "@/lib/providers/moneyrain/server";
import { moneyRainViewId } from "@/lib/providers/moneyrain/transport";

export async function reviewMoneyRain(form: FormData) {
  const user=await getSessionUser();
  if (!user || !isAdminEmail(user.email) || !moneyRainReviewReady((await headers()).get("host"))) notFound();
  const id=form.get("viewId");
  const decision=form.get("decision");
  if (typeof id!=="string" || !moneyRainViewId.test(id) ||
    (decision!=="approved" && decision!=="rejected")) redirect("/admin/moneyrain?result=invalid");
  if (decision==="approved" && (!canReleaseMoneyRain((await headers()).get("host")) || form.get("reconciled")!=="yes"))
    redirect("/admin/moneyrain?result=not_reconciled");
  const {data,error}=await getSupabaseAdmin().rpc("review_moneyrain_reward",{
    p_view_id:id,p_decision:decision,p_reviewer:user.id,
  });
  const result=error?"unavailable":(["approved","rejected","already_reviewed","not_found","unknown_user","invalid"].includes(data)?data:"unavailable");
  revalidatePath("/admin/moneyrain");
  redirect("/admin/moneyrain?result="+result);
}
