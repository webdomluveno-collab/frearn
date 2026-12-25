import { headers } from "next/headers";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "SplitGrid QA | Freearn", robots: { index: false, follow: false } };

export default async function SplitGridQaPage() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  // Admin access is already enforced by the existing /admin middleware.
  if (!/^deploy-preview-[0-9]+--freearnofficial\.netlify\.app$/.test(host)) notFound();

  const catalog = [
    { type: "Videos", detail: "Watch short videos when available." },
    { type: "Paid ads", detail: "View an ad for the stated time." },
    { type: "Microtasks", detail: "Complete a small task and submit any required proof." },
  ];

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <div className="rounded-3xl border border-violet-300/50 bg-violet-500/10 p-5 sm:p-8">
        <p className="text-sm font-semibold">SplitGrid · Admin preview</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Videos &amp; Tasks</h1>
        <p className="mt-2 text-sm">Sample catalog only. No live offers, credits or payouts.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {catalog.map((item) => <li key={item.type} className="rounded-2xl border p-4">
          <h2 className="font-semibold">{item.type}</h2><p className="mt-2 text-sm">{item.detail}</p>
        </li>)}
      </ul>
      <section className="space-y-2 rounded-2xl border p-4">
        <h2 className="font-semibold">Synthetic delivery check</h2>
        <p className="text-sm">Test SubID: <code>sg_qa_freearn_preview_2026</code></p>
        <p className="text-sm">Simulated payout: $0.50. Expected response: HTTP 200 / OK.</p>
        <p className="text-sm">A retry confirms transport only. Nothing here changes a user balance.</p>
      </section>
    </main>
  );
}
