"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, EmptyState } from "./fx/primitives";

/**
 * TimeWall launcher (live for all authenticated users).
 * The personalized wall URL is minted server-side for the signed-in user
 * (/api/providers/timewall/wall). A new tab remains the primary option;
 * an optional embedded view is available only after an explicit click. The
 * browser never sees secrets and never supplies the user id. The action
 * button stays disabled while the URL is being fetched (no double-click
 * spam); failures show a friendly retry instead of backend errors.
 */
export function TimewallWall() {
  const [embedded, setEmbedded] = useState(false);
  const [state, setState] = useState<{ status: "loading" } | { status: "error"; message: string } | { status: "ready"; url: string }>({
    status: "loading",
  });

  const load = useCallback(async () => {
    setEmbedded(false);
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/providers/timewall/wall", { credentials: "same-origin" });
      if (res.status === 401) {
        setState({ status: "error", message: "Please sign in again to load tasks." });
        return;
      }
      if (!res.ok) {
        setState({ status: "error", message: "Tasks are temporarily unavailable. Please try again later." });
        return;
      }
      const data = (await res.json()) as { url?: string };
      let url: URL | null = null;
      try { url = typeof data.url === "string" ? new URL(data.url) : null; } catch { /* invalid response */ }
      if (!url || url.protocol !== "https:" || url.username || url.password) {
        setState({ status: "error", message: "Tasks are temporarily unavailable. Please try again later." });
        return;
      }
      setState({ status: "ready", url: url.toString() });
    } catch {
      setState({ status: "error", message: "Could not load tasks. Check your connection and try again." });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === "loading") {
    return (
      <div className="provider-loading" role="status" aria-label="Loading tasks" aria-busy="true">
        <div className="skeleton skeleton-row" />
        <div className="skeleton skeleton-row" />
        <div className="skeleton skeleton-row" />
        <p className="muted">Preparing your TimeWall…</p>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div role="alert">
        <EmptyState icon="warning" title="Tasks unavailable right now" description={state.message}>
          <Button variant="secondary" onClick={() => void load()}>
            Try again
          </Button>
        </EmptyState>
      </div>
    );
  }

  const canEmbed = new URL(state.url).origin === "https://timewall.io";
  return (
    <div className="surface muted-panel provider-ready min-w-0">
      <p>
        <strong>Your personal TimeWall is ready.</strong>
      </p>
      <p className="muted">Complete surveys, tasks, games and more. A new tab is recommended for the most reliable experience.</p>
      <div className="flex flex-wrap gap-3">
      <ButtonLink href={state.url} target="_blank" rel="noopener noreferrer">
        Open TimeWall
      </ButtonLink>
      {canEmbed && <Button variant="secondary" onClick={() => setEmbedded(value => !value)} aria-expanded={embedded} aria-controls="timewall-embedded-view">
        {embedded ? "Close embedded view" : "Show TimeWall here"}
      </Button>}
      </div>
      {canEmbed && <p className="muted text-sm">If your browser blocks third-party cookies or shows Session Blocked, use Open TimeWall instead.</p>}
      {embedded && canEmbed && <iframe id="timewall-embedded-view" title="TimeWall offerwall"
        src={state.url} loading="lazy" referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
        className="h-[800px] min-h-[480px] w-full rounded-2xl border" />}
    </div>
  );
}
