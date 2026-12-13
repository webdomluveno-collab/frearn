"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/fx/icon";

type Stock = { stored: number; issued: number; remaining: number; pending: number; excluded: number };
const ENDPOINT = "/api/admin/rewards/quick-stock";
const EXAMPLES = ["AAAAA-BBBBB-CCCCC", "DDDDD-EEEEE-FFFFF", "GGGGG-HHHHH-IIIII"];

export function QuickKeyStock({ preview = false }: { preview?: boolean }) {
  const [stock, setStock] = useState<Stock | null>(preview
    ? { stored: 12, issued: 4, remaining: 8, pending: 0, excluded: 0 }
    : null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const demo = useRef(new Set<string>());
  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    void fetch(ENDPOINT, { cache: "no-store", signal: controller.signal }).then(async (res) => {
      if (!res.ok) throw new Error();
      const counts = await res.json();
      if (!controller.signal.aborted) setStock(counts);
    }).catch(() => {
      if (!controller.signal.aborted) setMessage("Key stock is unavailable. Try refreshing this page.");
    });
    return () => controller.abort();
  }, [preview]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busyRef.current || !field.current) return;
    const key = field.current.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}(?:-[A-Z0-9]{5}){2,4}$/.test(key)) {
      setMessage("Check the Steam key format and try again.");
      field.current.focus();
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (preview) {
        if (!EXAMPLES.includes(key)) {
          field.current.value = "";
          setMessage("Use a sample key in this demo, not a real Steam key.");
          return;
        }
        if (demo.current.has(key)) {
          setMessage("This key is already in stock.");
          return;
        }
        demo.current.add(key);
        setStock((prev) => prev && { ...prev, stored: prev.stored + 1, remaining: prev.remaining + 1, pending: prev.pending + 1 });
      } else {
        const res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ key }),
        });
        if (!res.ok) {
          setMessage(res.status === 409
            ? "This key is already in stock."
            : res.status === 429
              ? "Too many attempts. Wait a minute and try again."
              : "Could not confirm the save. Try again.");
          return;
        }
        setStock(await res.json());
      }
      field.current.value = "";
      setMessage(preview ? "Sample saved for this demo only. Ready for the next one." : "Key saved. Ready for the next one.");
    } catch {
      setMessage("Could not confirm the save. Try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
      field.current?.focus();
      field.current?.select();
    }
  }

  return (
    <section aria-labelledby="steam-key-stock" className="surface mx-auto w-full max-w-3xl space-y-5 rounded-2xl p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#eee9ff] text-[#5236a5]" aria-hidden="true"><Icon name="gift" size={23} /></span>
        <div>
          <h1 id="steam-key-stock" className="text-xl font-semibold">Steam keys</h1>
          <p className="muted text-sm">{preview ? "Demo only. Never enter real keys here." : "Paste a key, save it, then paste the next one."}</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {([["Stored", stock?.stored], ["Given out", stock?.issued], ["Remaining", stock?.remaining]] as const).map(([label, count]) => (
          <div className="rounded-xl border border-border p-3" key={label}>
            <dt className="muted text-xs sm:text-sm">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{count ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <form className="flex flex-col gap-2 sm:flex-row sm:items-end" aria-busy={busy} onSubmit={save} autoComplete="off">
        <label className="min-w-0 flex-1 text-sm font-medium">
          Steam key
          <input ref={field} type="password" className="mt-1 block min-h-[44px] w-full rounded-xl border border-border bg-background px-3 font-mono" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="done" placeholder="XXXXX-XXXXX-XXXXX" required maxLength={45} readOnly={busy} />
        </label>
        <button type="submit" className="btn btn-primary min-h-[44px]" disabled={busy || !stock}>{busy ? "Saving…" : "Save key"}</button>
      </form>
      {preview && <button type="button" className="text-link text-sm" onClick={() => {
        if (field.current) { field.current.value = EXAMPLES.find((key) => !demo.current.has(key)) ?? EXAMPLES[0]; field.current.focus(); }
      }}>Use a sample key</button>}
      <p role="status" aria-atomic="true" className="min-h-5 text-sm">{message}</p>
      {!!stock?.pending && <p className="muted text-sm">{stock.pending} of the remaining keys are awaiting review. Saving does not give out a key.</p>}
      {!!stock?.excluded && <p className="muted text-sm">{stock.excluded} unavailable keys are excluded from Remaining.</p>}
    </section>
  );
}
