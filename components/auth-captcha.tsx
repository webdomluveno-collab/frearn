"use client";

import { useEffect, useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";

export const captchaSiteKey = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY?.trim() ?? "";

export function useAuthCaptcha() {
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  return {
    token,
    setToken,
    attempt,
    enabled: Boolean(captchaSiteKey),
    ready: !captchaSiteKey || Boolean(token),
    reset: () => { setToken(null); setAttempt((n) => n + 1); },
  };
}

/** The widget issues one-use tokens. Supabase Auth validates them server-side
 * once its CAPTCHA setting has been enabled; client success is not trust.
 * A remount after every submission obtains a fresh challenge. */
export function AuthCaptcha({ onToken, attempt }: {
  onToken: (token: string | null) => void;
  attempt: number;
}) {
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(false);
  const [retry, setRetry] = useState(0);
  const [size, setSize] = useState<"normal" | "compact">("normal");
  useEffect(() => {
    if (typeof window.matchMedia === "function" && window.matchMedia("(max-width: 380px)").matches) {
      setSize("compact");
    }
  }, []);
  const failed = () => { onToken(null); setFailure(true); };

  if (!captchaSiteKey) return null;
  return (
    <div className="field" aria-label="Security check">
      <HCaptcha
        key={`${attempt}-${retry}-${size}`}
        sitekey={captchaSiteKey}
        size={size}
        reCaptchaCompat={false}
        onReady={() => setReady(true)}
        onLoad={() => setReady(true)}
        onVerify={(token) => { setFailure(false); onToken(token); }}
        onExpire={failed}
        onChalExpired={failed}
        onError={failed}
      />
      {failure ? (
        <p role="alert" className="small">
          Security check could not be completed.{" "}
          <button type="button" className="text-link" onClick={() => {
            onToken(null);
            setFailure(false);
            setReady(false);
            setRetry((n) => n + 1);
          }}>Try again</button>
        </p>
      ) : !ready ? <p className="small muted" role="status">Loading security check…</p> : null}
    </div>
  );
}
