import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";
import { buildOiiiPreview, getOiiiPreviewConfig } from "@/lib/providers/oiii/preview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function OiiiPreviewPage() {
  const config = getOiiiPreviewConfig(headers().get("host"));
  if (!config) notFound();
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email)) notFound();
  const preview = buildOiiiPreview(config.placement, config.secret, user.id);

  return (
    <main className="container max-w-3xl space-y-6 py-10">
      <div>
        <p className="text-sm font-semibold text-muted-foreground">Admin only · Test placement</p>
        <h1 className="text-2xl font-bold tracking-tight">Oiii preview</h1>
      </div>
      <p>Inspect a dedicated Oiii test placement. Do not complete live offers from this preview. This integration never records rewards or reversals in Freearn.</p>
      <a href={preview.url} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-[44px] items-center rounded-full border px-6 py-3 font-semibold">
        Open test offerwall ↗
      </a>
      <dl className="space-y-3 rounded-xl border p-4 text-sm">
        <div><dt className="font-semibold">Dashboard test user ID</dt><dd className="break-all font-mono">{preview.subId}</dd></div>
        <div><dt className="font-semibold">Test postback URL</dt><dd className="break-all font-mono">{config.origin}/api/providers/oiii/postback</dd></div>
      </dl>
    </main>
  );
}
