"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/fx/primitives";
import { Brand } from "@/components/fx/brand";
import { Icon } from "@/components/fx/icon";
import { TallyMark } from "@/components/fx/tally";
import { ThemeControl } from "@/components/theme-controls";
import styles from "./auth-forms.module.css";
import { NATIVE_CRYPTO_NAMES, PAYOUT_RULES } from "@/lib/withdrawals";
import { centsToUsd } from "@/lib/money";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/auth/client";
import { siteConfig } from "@/config/site";
import { COUNTRIES, isValidCountryCode, normalizeCountryCode } from "@/lib/countries";
import { AuthCaptcha, useAuthCaptcha } from "./auth-captcha";
import { AGE_CONFIRMATION_LABEL } from "@/lib/auth/age-policy";

function AuthShell({ title, sub, mode, registerHref = "/register", children }: {
  title: string;
  sub: string;
  mode?: "login" | "register";
  registerHref?: string;
  children: ReactNode;
}) {
  return (
    <div className={`auth-page ${styles.auth}`}>
      <a className="skip-link" href="#auth-main">
        Skip to form
      </a>
      <aside className="auth-brand-panel">
        <Brand />
        <div className="auth-brand-story">
          <span className="eyebrow">FREEARN / YOUR TIME COUNTS</span>
          <h2>YOUR TIME.<br />YOUR NEXT<br /><span>MOVE.</span></h2>
          <p>Share your opinion. Discover offers. Make your free time count, at your own pace.</p>
          <ul className={styles.perks} aria-label="Joining Freearn">
            <li>Free to join</li>
            <li>No deposits</li>
            <li>18+</li>
          </ul>
          <div className={styles.benefits}>
            <span><Icon name="wallet" size={17} />Cash out from just {centsToUsd(PAYOUT_RULES.revolut.minimumCents)} with Revolut.</span>
            <span><Icon name="check" size={17} />Native crypto from {centsToUsd(PAYOUT_RULES.cfx.minimumCents)}: {NATIVE_CRYPTO_NAMES}</span>
            <small>Manual review comes first. Payout timing can vary.</small>
          </div>
          <div className={styles.pattern} aria-hidden="true"><TallyMark size={144} /></div>
        </div>
        <span className="auth-brand-footer">At your pace. On your terms.</span>
      </aside>
      <main id="auth-main" className="auth-form-panel">
        <header className="auth-topbar">
          <ThemeControl />
          <div className="auth-mobile-brand">
            <Brand />
          </div>
          <Link href="/" className="text-link">
            Back to Freearn
          </Link>
        </header>
        <div className="auth-form-container">
          <span className={styles.accountLabel}>YOUR ACCOUNT</span>
          <h1>{title}</h1>
          <p className="auth-description">{sub}</p>
          {mode && (
            <nav className={styles.authTabs} aria-label="Account navigation">
              <Link href="/login" aria-current={mode === "login" ? "page" : undefined}>Sign in</Link>
              <Link href={registerHref} aria-current={mode === "register" ? "page" : undefined}>Create account</Link>
            </nav>
          )}
          {children}
        </div>
        <footer className="auth-footer">
          <span>© {new Date().getFullYear()} {siteConfig.name}</span>
          <Link href="/contact">Need a hand?</Link>
        </footer>
      </main>
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p id="auth-error" role="alert" className="form-error">
      {message}
    </p>
  );
}

function NotConfigured() {
  return (
    <div className="notice notice-warning" role="alert">
      Sign-in is unavailable: authentication is not configured yet. Please try again later.
    </div>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  minLength,
  forgotLink,
  describedBy = "auth-error",
}: {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  minLength?: number;
  forgotLink?: boolean;
  describedBy?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <div className="auth-password-label">
        <label htmlFor={id}>{label}</label>
        {forgotLink && <Link href="/forgot-password">Forgot password?</Link>}
      </div>
      <div className="password-input">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={128}
          minLength={minLength}
          required
          aria-describedby={describedBy}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          <Icon name={visible ? "eye-off" : "eye"} size={18} />
        </button>
      </div>
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const captcha = useAuthCaptcha();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!configured) return;
    if (!captcha.ready) { setError("Please complete the security check."); return; }
    setError(null);
    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: captcha.token ?? undefined } });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
      captcha.reset();
    }
  }

  return (
    <AuthShell title="Welcome back." sub="Pick up where you left off." mode="login">
      {!configured && <NotConfigured />}
      <form className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            required
            aria-describedby="auth-error"
          />
        </div>
        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          forgotLink
        />
        <AuthCaptcha onToken={captcha.setToken} attempt={captcha.attempt} />
        <FormError message={error} />
        <Button type="submit" className="full-width" disabled={loading || !configured || !captcha.ready} aria-busy={loading}>
          {loading ? "Signing in…" : "Log in"}
        </Button>
      </form>
      <p className="auth-switch">
        New around here? <Link href="/register">Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterForm({ referralCode = null }: { referralCode?: string | null } = {}) {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const captcha = useAuthCaptcha();
  const [checkEmail, setCheckEmail] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!configured) return;
    if (!captcha.ready) { setError("Please complete the security check."); return; }
    setError(null);
    if (!ageConfirmed) { setError("Please confirm that you meet the age requirement."); return; }
    // Country must be a 2-letter ISO code (char(2) column) — never a full name.
    const countryCode = normalizeCountryCode(country);
    if (!isValidCountryCode(countryCode)) {
      setError("Please select your country from the list.");
      return;
    }
    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { country: countryCode, age_confirmed_18_plus: true, ...(referralCode ? { referral_code: referralCode } : {}) },
          captchaToken: captcha.token ?? undefined,
          emailRedirectTo: `${siteConfig.url}/auth/callback?next=/dashboard`,
        },
      });
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      // If email confirmation is on, there is no session yet — tell the user to check email.
      if (!data.session) {
        setCheckEmail(true);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setLoading(false);
      captcha.reset();
    }
  }

  if (checkEmail) {
    return (
      <AuthShell title="Check your email" sub="We sent you a confirmation link.">
        <div className="auth-success">
          <span className="success-symbol">
            <Icon name="check" size={28} />
          </span>
          <p>
            Click the link in the email to verify your account, then sign in. The link brings
            you straight to your dashboard.
          </p>
          <p className="auth-switch">
            <Link href="/login">Back to log in</Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Make it yours." sub="Create your free Freearn account." mode="register" registerHref={referralCode ? `/register?ref=${encodeURIComponent(referralCode)}` : "/register"}>
      {!configured && <NotConfigured />}
      {referralCode && <p className="notice">Invitation link detected. If valid, your new account may be attributed to the inviter. This does not change your earnings.</p>}
      <form className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="r-email">Email address</label>
          <input
            id="r-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            required
            aria-describedby="auth-error"
          />
        </div>
        <PasswordField
          id="r-pass"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={8}
        />
        <p className="small muted">At least 8 characters.</p>
        <div className="field">
          <label htmlFor="r-country">Country</label>
          <select
            id="r-country"
            required
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            aria-describedby="auth-error"
          >
            <option value="" disabled>
              Select your country
            </option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <label className="terms-row">
          <input type="checkbox" required /> I accept the <Link href="/terms">Terms</Link> and{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </label>
        <label className="terms-row">
          <input type="checkbox" required checked={ageConfirmed} onChange={(e) => setAgeConfirmed(e.target.checked)} />
          {AGE_CONFIRMATION_LABEL}
        </label>
        <AuthCaptcha onToken={captcha.setToken} attempt={captcha.attempt} />
        <FormError message={error} />
        <Button type="submit" className="full-width" disabled={loading || !configured || !captcha.ready || !ageConfirmed} aria-busy={loading}>
          {loading ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}

export function ForgotForm() {
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const captcha = useAuthCaptcha();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!configured) return;
    if (!captcha.ready) { setError("Please complete the security check."); return; }
    setError(null);
    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${siteConfig.url}/auth/callback?next=/reset-password`,
        captchaToken: captcha.token ?? undefined,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed. Please try again.");
    } finally {
      setLoading(false);
      captcha.reset();
    }
  }

  return (
    <AuthShell title="Reset your password." sub="Enter your email and we’ll send a reset link.">
      {!configured && <NotConfigured />}
      {done ? (
        <div className="auth-success">
          <span className="success-symbol">
            <Icon name="check" size={28} />
          </span>
          <h2>Your next step is clear.</h2>
          <p>If an account exists for that email, a reset link is on its way.</p>
          <p className="auth-switch">
            <Link href="/login">Back to log in</Link>
          </p>
        </div>
      ) : (
        <form className="form-stack" onSubmit={submit}>
          <div className="field">
            <label htmlFor="f-email">Email address</label>
            <input
              id="f-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              required
              aria-describedby="auth-error"
            />
          </div>
          <AuthCaptcha onToken={captcha.setToken} attempt={captcha.attempt} />
        <FormError message={error} />
          <Button type="submit" className="full-width" disabled={loading || !configured || !captcha.ready} aria-busy={loading}>
            {loading ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
      <p className="auth-switch">
        <Link href="/login">Back to log in</Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!configured) return;
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const supabase = getSupabaseBrowser();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed. The link may have expired.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="A fresh start for your account." sub="Choose a new password below.">
      {!configured && <NotConfigured />}
      <form className="form-stack" onSubmit={submit}>
        <PasswordField
          id="n-pass"
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={8}
        />
        <div className="field">
          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            maxLength={128}
            required
            placeholder="The same new password"
          />
        </div>
        <FormError message={error} />
        <Button type="submit" className="full-width" disabled={loading || !configured} aria-busy={loading}>
          {loading ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthShell>
  );
}
