import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { QuickKeyStock } from "@/components/rewards/quick-key-stock";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function QuickKeyDemo() {
  const host = (await headers()).get("host")?.split(":")[0] ?? "";
  if (process.env.CONTEXT !== "deploy-preview" ||
      !/^deploy-preview-\d+--(?:freearn|freearnofficial)\.netlify\.app$/.test(host)) notFound();
  return <main className="mx-auto max-w-4xl space-y-4 p-5 sm:p-8">
    <Link href="/" className="text-link text-sm">← Freearn</Link>
    <QuickKeyStock preview />
  </main>;
}
