import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export const TELEGRAM_COMMUNITY_URL = "https://t.me/freearonline";

/** Official, unmodified Telegram mark from telegram.org/tour/screenshots. */
export function TelegramIcon({ size = 24 }: { size?: number }) {
  return (
    <Image
      src="/brand/telegram.svg"
      alt=""
      width={size}
      height={size}
      unoptimized
    />
  );
}

export function TelegramLink({
  children = "Join our Telegram",
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <a
      className={`telegram-link ${className}`}
      href={TELEGRAM_COMMUNITY_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <TelegramIcon /> <span>{children}</span>
      <span className="community-external" aria-hidden="true">
        ↗
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function CommunitySection() {
  return (
    <section
      id="community"
      className="community-section"
      aria-labelledby="community-title"
    >
      <div className="community-art" aria-hidden="true" data-reveal>
        <div className="community-orbit">
          <TelegramIcon size={90} />
        </div>
        <div className="community-bubble community-bubble-one">
          <span>GOOD FINDS.</span>
          <i />
          <i />
        </div>
        <div className="community-bubble community-bubble-two">
          <span>SHARED IDEAS.</span>
          <i />
          <i />
        </div>
        <svg className="community-thread" viewBox="0 0 400 320" fill="none">
          <path
            d="M45 80C100 10 315 15 350 140S170 345 95 255S130 100 205 155"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="5 8"
          />
        </svg>
        <span className="community-art-note">A LITTLE MORE CONNECTED.</span>
      </div>
      <div className="community-copy" data-reveal>
        <span className="eyebrow">THE FREEARN COMMUNITY</span>
        <h2 id="community-title">
          More than rewards.
          <br />
          <span>A community.</span>
        </h2>
        <p>
          Connect with other Freearn members, discover new earning
          opportunities, stay updated and share your experience.
        </p>
        <TelegramLink className="community-button" />
        <span className="community-handle">Find us at @freearonline</span>
      </div>
    </section>
  );
}

/** Native disclosure remains keyboard accessible, including before hydration. */
export function PublicMobileMenu() {
  return (
    <details className="freearn-mobile-menu">
      <summary aria-label="Open navigation menu">
        <span aria-hidden="true">☰</span>
      </summary>
      <nav
        className="community-menu-links"
        aria-label="Mobile public navigation"
      >
        <Link href="/#discover">Discover</Link>
        <Link href="/#how-it-works">How it works</Link>
        <Link href="/#withdrawals">Payouts</Link>
        <Link href="/login">Log in</Link>
        <Link href="/register">Create an account</Link>
        <div className="community-menu-group">
          <strong>Community</strong>
          <TelegramLink>Telegram</TelegramLink>
        </div>
      </nav>
    </details>
  );
}
