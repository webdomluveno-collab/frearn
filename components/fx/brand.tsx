import Link from "next/link";
import { siteConfig } from "@/config/site";
/** The Freearn Flare: an F cut from three forward-moving ribbons. */
export function FreearnMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 4H38L33 13H21L18 19H31L26 28H14L9 37H0L12 4Z"
        fill="currentColor"
      />
      <path d="M30 30H38L34 37H26L30 30Z" fill="var(--brand-pop, #ff916b)" />
    </svg>
  );
}
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand ${light ? "brand-light" : ""}`}
      aria-label={`${siteConfig.name} home`}
    >
      <FreearnMark />
      <span>
        {siteConfig.logoText.toLowerCase()}
        <span className="brand-period">✦</span>
      </span>
    </Link>
  );
}
