"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink, EmptyState } from "./fx/primitives";

/** Admin preview or gated live wall. Session-bound URLs are minted server-side. */
export function OfferwallggPreview() {
  const [state, setState] = useState<
    { type: "loading" } | { type: "error" } | { type: "ready"; url: string; previewOnly: boolean }
  >({ type: "loading" });

  const load = useCallback(async () => {
    setState({ type: "loading" });
    try {
      const response = await fetch("/api/providers/offerwallgg/wall", { credentials: "same-origin" });
      if (!response.ok) return setState({ type: "error" });
      const data = (await response.json()) as { url?: string; previewOnly?: boolean };
      if (typeof data.previewOnly !== "boolean" || !data.url) return setState({ type: "error" });
      const url = new URL(data.url);
      if (
        url.origin !== "https://offerwall.gg" ||
        !/^\/wall\/[a-f0-9]{32}$/.test(url.pathname) ||
        (data.previewOnly && (url.searchParams.has("userId") || url.searchParams.has("userid"))) ||
        (!data.previewOnly && (!url.searchParams.has("userId") || url.searchParams.has("userid")))
      ) {
        return setState({ type: "error" });
      }
      setState({ type: "ready", url: data.url, previewOnly: data.previewOnly });
    } catch {
      setState({ type: "error" });
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (state.type === "loading") {
    return <p role="status">Loading Offerwall.GG preview…</p>;
  }

  if (state.type === "error") {
    return (
      <div role="alert">
        <EmptyState
          icon="warning"
          title="Offerwall.GG preview unavailable"
          description="Check that the placement is active and preview is enabled."
        >
          <Button variant="secondary" onClick={() => void load()}>Try again</Button>
        </EmptyState>
      </div>
    );
  }

  if (!state.previewOnly) {
    return (
      <div className="surface muted-panel provider-ready space-y-3">
        <p><strong>Find your next offer on Offerwall.GG</strong></p>
        <p className="muted">Offers, surveys, games and short ads open in a new tab. Your Freearn account stays linked, and rewards appear after the provider confirms completion.</p>
        <ButtonLink href="/api/providers/offerwallgg/wall?open=1" target="_blank" rel="noopener noreferrer">
          Open Offerwall.GG in a new tab
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="surface muted-panel provider-ready">
        <p><strong>Offerwall.GG preview only — rewards disabled.</strong></p>
        <p className="muted">Explore the offers below. Rewarded clicks are disabled in preview mode.</p>
      </div>

      <div className="wall-frame">
        <iframe
          src={state.url}
          title="Offerwall.GG — admin preview only, rewards disabled"
          loading="lazy"
          allow="clipboard-write"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      </div>

      <p className="muted">
        If the embedded preview is blocked by your placement settings, check your allowed domains
        or <ButtonLink href={state.url} target="_blank" rel="noopener noreferrer">open the wall in a new tab</ButtonLink>.
      </p>
    </div>
  );
}
