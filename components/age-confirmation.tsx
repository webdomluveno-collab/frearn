"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AGE_CONFIRMATION_LABEL } from "@/lib/auth/age-policy";
import { Button } from "@/components/fx/primitives";

export function AgeConfirmation() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!checked || pending) return;
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/api/account/age-confirmation", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      if (!response.ok) throw new Error("Confirmation failed");
      router.refresh();
    } catch {
      setError(true);
    } finally { setPending(false); }
  }
  return (
    <section className="surface" aria-labelledby="age-title">
      <h2 id="age-title">One quick eligibility check</h2>
      <p>To open earning opportunities, please confirm that you meet our age requirement. We do not request your date of birth or identity documents for this declaration.</p>
      <form className="form-stack" onSubmit={submit}>
        <label className="terms-row">
          <input type="checkbox" required checked={checked} onChange={(event) => setChecked(event.target.checked)} />
          {AGE_CONFIRMATION_LABEL}
        </label>
        {error && <p role="alert">We could not save your confirmation. Please try again.</p>}
        <Button type="submit" disabled={!checked || pending}>{pending ? "Confirming…" : "Confirm and continue"}</Button>
      </form>
      <p>You can still access your <Link href="/dashboard/wallet" className="text-link">wallet and withdrawals</Link> without confirming eligibility for new opportunities.</p>
    </section>
  );
}
