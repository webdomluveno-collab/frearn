import React from "react";
import { createRoot } from "react-dom/client";
import { RewardsView } from "../../../components/rewards/rewards-view";
import { FxAppShell } from "../../../components/fx/app-shell";
import { AppearanceProvider } from "../../../components/theme-controls";
import { RewardsAdmin } from "../../../components/rewards/admin-view";
import { LaunchBanner } from "../../../components/rewards/launch-banner";
import {
  INTRO_TERMS,
  LAUNCH_START,
  LAUNCH_END,
  type LaunchPromotion,
} from "../../../lib/rewards/launch";
import { fixture } from "./fixture";
import "../../../app/globals.css";
import "../../../app/fx/base.css";
import "../../../app/fx/product.css";
import "../../../app/fx/public.css";
import "../../../app/fx/art-direction.css";
import "../../../app/fx/redesign.css";
import "../../../app/fx/consumer.css";
import "../../../app/fx/community.css";
import "../../../app/fx/authenticated.css";
import "./preview.css";
const params = new URLSearchParams(location.search),
  sample = structuredClone(fixture);
if (params.has("new")) sample.entries = [];
if (params.has("empty")) {
  sample.entries = [];
  sample.period = null;
  sample.pool = [];
  sample.collection = [];
}
const launch: LaunchPromotion = {
  name: "Freearn Grand Opening Weekend",
  start: LAUNCH_START,
  end: LAUNCH_END,
  serverTime: new Date(
    Date.parse(LAUNCH_START) - 1000 * (2 * 86400 + 3 * 3600 + 17 * 60),
  ).toISOString(),
  phase: "upcoming",
  milestone: 500,
  cap: 1,
  seats: 5,
  regularSeats: 5,
  regularCap: 4,
  terms: INTRO_TERMS,
  regularTerms: fixture.period!.settings.terms,
};
if (params.has("launch")) {
  sample.launch = launch;
  sample.period = null;
  sample.entries = [];
  sample.collection = [];
  sample.pool = [];
}
const admin = {
  config: {
    settings: fixture.period!.settings,
    effective_at: fixture.period!.start,
  },
  paused: true,
  inventory: [
    {
      id: "synthetic-key",
      title: "Synthetic preview game",
      app_id: null,
      region: "GLOBAL",
      status: "available",
      cost_cents: 100,
      source: "Synthetic local fixture",
      batch: "preview",
      entry_id: null,
      period_id: null,
    },
  ],
  counts: { available: 20, reserved: 8, assigned: 1 },
  cost: 2900,
  periods: [],
  entries: [],
  reports: [],
  audit: [],
};
createRoot(document.getElementById("root")!).render(
  <AppearanceProvider>
    {params.has("marketing") ? (
      <div className="fx-site">
        <p style={{ textAlign: "center", padding: 12 }}>
          DISCONNECTED PREVIEW · synthetic funded capacity · not a live offer
        </p>
        <LaunchBanner campaign={launch} />
      </div>
    ) : params.has("admin") ? (
      <RewardsAdmin initial={admin} preview />
    ) : (
      <FxAppShell
        email="preview@example.invalid"
        initial="P"
        availableCents={2450}
        rewardsEnabled
      >
        <RewardsView initial={sample} preview />
      </FxAppShell>
    )}
  </AppearanceProvider>,
);
