"use client";
import { useEffect, useRef, useState } from "react";
import { TelegramLink } from "./community";
import { Icon } from "./fx/icon";

const DISMISS_KEY = "freearn-community-dismissed-v1";

export function CommunityInvitation() {
  const [dismissed, setDismissed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "true");
    } catch {
      /* Invitation still works with storage disabled. */
    }
  }, []);
  if (dismissed) return null;
  return (
    <div
      className="community-invitation"
      ref={host}
      role="region"
      aria-label="Freearn community invitation"
    >
      <div>
        <strong>A little more connected.</strong>
        <p>
          Meet other Freearn members, share your experience and stay in the
          loop.
        </p>
      </div>
      <TelegramLink />
      <button
        type="button"
        className="community-dismiss"
        aria-label="Dismiss community invitation"
        onClick={() => {
          // Move keyboard focus to a stable next destination before removing the focused button.
          const main = host.current?.closest("main");
          setDismissed(true);
          main?.focus({ preventScroll: true });
          try {
            localStorage.setItem(DISMISS_KEY, "true");
          } catch {
            /* Dismiss for this view when storage is unavailable. */
          }
        }}
      >
        <Icon name="close" size={17} />
      </button>
    </div>
  );
}
