"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Progressive enhancement: content is visible without JS. Motion never changes financial values. */
export function MotionRoot({
  children,
  control = true,
}: {
  children: ReactNode;
  control?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let observer: IntersectionObserver | undefined;
    let frame = 0;
    function updateDepth() {
      frame = 0;
      if (!el || paused || preference.matches || window.innerWidth < 900)
        return;
      el.querySelectorAll<HTMLElement>("[data-depth]").forEach((item) => {
        const distance = Math.max(
          -18,
          Math.min(
            18,
            (innerHeight / 2 - item.getBoundingClientRect().top) * 0.035,
          ),
        );
        item.style.setProperty("--depth-shift", `${distance}px`);
      });
    }
    function onScroll() {
      if (paused || preference.matches || window.innerWidth < 900) return;
      if (!frame) frame = requestAnimationFrame(updateDepth);
    }
    function configure() {
      if (!el) return;
      observer?.disconnect();
      el.dataset.motion = paused || preference.matches ? "paused" : "ready";
      if (paused || preference.matches) return;
      observer = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.setAttribute("data-visible", "true");
              observer?.unobserve(entry.target);
            }
          }),
        { threshold: 0.07 },
      );
      el.querySelectorAll("[data-reveal]").forEach((item) =>
        observer?.observe(item),
      );
      updateDepth();
    }
    configure();
    preference.addEventListener("change", configure);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer?.disconnect();
      preference.removeEventListener("change", configure);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [children, paused]);
  return (
    <div
      ref={root}
      className="motion-root"
      data-motion={paused ? "paused" : undefined}
    >
      {control && (
        <button
          className="motion-switch"
          onClick={() => setPaused(!paused)}
          aria-pressed={paused}
        >
          {paused ? "Motion paused" : "Pause motion"}
          <span aria-hidden="true">{paused ? "▷" : "Ⅱ"}</span>
        </button>
      )}
      {children}
    </div>
  );
}

/** Replays only when a verified server value changes. Never counts up or interpolates money. */
export function VerifiedAmount({
  value,
  children,
}: {
  value: number;
  children: ReactNode;
}) {
  return (
    <span key={value} className="verified-amount">
      {children}
    </span>
  );
}
