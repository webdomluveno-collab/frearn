import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth-forms";
import { getSignupReferralCode } from "@/lib/referrals/server";

// Auth forms carry no indexable content.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function RegisterPage({
  searchParams,
}: { searchParams: Promise<{ ref?: string | string[] }> }) {
  const { ref } = await searchParams;
  const referralCode = await getSignupReferralCode(ref);
  return <RegisterForm referralCode={referralCode} />;
}
