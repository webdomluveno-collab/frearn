import React from "react";
import { createRoot } from "react-dom/client";
import { RewardsView } from "../../../components/rewards/rewards-view";
import { FxAppShell } from "../../../components/fx/app-shell";
import { AppearanceProvider } from "../../../components/theme-controls";
import { RewardsAdmin } from "../../../components/rewards/admin-view";
import { buildAnnouncement } from "../../../lib/rewards/announcement";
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
if (params.has("pending")) {
  sample.entries[0].reconciled_cents = sample.entries[0].confirmed_cents;
  sample.entries[0].entitlements.forEach((t) => {
    t.stock = false;
  });
}
if (params.has("configured")) {
  const rules = {
    ...fixture.period!.settings,
    fulfillment_model: "flexible" as const,
  };
  Object.assign(admin, {
    config: { settings: rules, effective_at: LAUNCH_END },
    launch: { intro_id: "weekend", regular_id: "regular", approved_at: null },
    periods: [
      {
        id: "weekend",
        starts_at: LAUNCH_START,
        ends_at: LAUNCH_END,
        settings: { ...rules, milestone_cents: 500, user_cap: 1 },
        funded_cost_cents: 0,
        issued_cost_cents: 0,
        remaining_places: 0,
        participants: 100,
        outstanding: 100,
      },
    ],
    flexible: [
      {
        period_id: "weekend",
        starts_at: LAUNCH_START,
        budget_cents: 20000,
        unit_cost_cents: 100,
        committed_cents: 10000,
        enrollment_paused: false,
        participants: 100,
        completed_intro: 100,
        entitlements: 100,
        outstanding: 100,
        available_keys: 20,
        additional_keys: 80,
        expenditure_cents: 0,
        outstanding_liability_cents: 10000,
      },
    ],
    fulfillment: {
      participants: 100,
      completed_intro: 100,
      entitlements: 100,
      available_keys: 20,
      outstanding: 100,
      additional_keys: 80,
      replenishment_cost_cents: 8000,
      outstanding_liability_cents: 10000,
      committed_cents: 10000,
      budget_cents: 20000,
      expenditure_cents: 0,
    },
  });
}
const announcement = buildAnnouncement(
  null,
  new Date(
    params.has("weekly")
      ? "2026-12-13T23:00:00Z"
      : params.has("weekend")
        ? "2026-12-11T12:00:00Z"
        : "2026-12-09T12:00:00Z",
  ),
);
createRoot(document.getElementById("root")!).render(
  <AppearanceProvider>
    {params.has("marketing") ? (
      <div className="fx-site">
        <p style={{ textAlign: "center", padding: 12 }}>
          DISCONNECTED PREVIEW · synthetic campaign · not a live offer
        </p>
        <LaunchBanner campaign={announcement} />
      </div>
    ) : params.has("announcement-dashboard") ||
      params.has("announcement-rewards") ? (
      <FxAppShell
        email="preview@example.invalid"
        initial="P"
        availableCents={2450}
        rewardsEnabled
      >
        <p>DISCONNECTED VISUAL QA · Synthetic account · No live actions</p>
        {params.has("announcement-dashboard") ? (
          <>
            <div className="today-heading">
              <h1>Hey there. Let’s find your thing.</h1>
            </div>
            <LaunchBanner campaign={announcement} compact />
            <div className="surface" style={{ padding: 28 }}>
              Your dashboard · Normal earnings stay yours.
            </div>
          </>
        ) : (
          <LaunchBanner campaign={announcement} heading="h1" />
        )}
      </FxAppShell>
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
