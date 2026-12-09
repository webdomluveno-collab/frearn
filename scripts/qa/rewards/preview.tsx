import React from "react";
import { createRoot } from "react-dom/client";
import { RewardsView } from "../../../components/rewards/rewards-view";
import { FxAppShell } from "../../../components/fx/app-shell";
import { AppearanceProvider } from "../../../components/theme-controls";
import { RewardsAdmin } from "../../../components/rewards/admin-view";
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
    {params.has("admin") ? (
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
