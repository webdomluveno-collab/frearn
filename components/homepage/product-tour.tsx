"use client";
import { useState } from "react";
import { BalanceOverview } from "@/components/fx/balance-overview";
import { ActivityScene } from "@/components/fx/activity-scene";
import { EmptyState } from "@/components/fx/primitives";
import { FreearnMark } from "@/components/fx/brand";

/** Read-only public tour shares actual product presenters. No identity, backend requests or submit actions. */
export function ProductTour() {
  const [tab, setTab] = useState<"earn" | "wallet" | "activity">("earn");
  return (
    <div className="product-tour">
      <div className="tour-top">
        <span>
          <FreearnMark size={22} /> Your Freearn
        </span>
        <span>READ-ONLY PRODUCT TOUR</span>
      </div>
      <div className="tour-layout">
        <nav aria-label="Product tour screens">
          {(
            [
              ["earn", "Discover"],
              ["wallet", "Wallet"],
              ["activity", "Activity"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
            >
              {label}
              <span aria-hidden="true">↗</span>
            </button>
          ))}
        </nav>
        <div className="tour-screen" key={tab}>
          {tab === "earn" ? (
            <>
              <span className="eyebrow">A PLACE FOR YOUR NEXT DISCOVERY</span>
              <h3>What feels like you?</h3>
              <div className="tour-categories">
                <div>
                  <ActivityScene kind="surveys" />
                  <strong>Share your perspective</strong>
                  <span>Surveys through research partners</span>
                </div>
                <div>
                  <ActivityScene kind="games" />
                  <strong>Try something new</strong>
                  <span>Games, offers & tasks</span>
                </div>
              </div>
              <p>Actual availability is shown after you sign in.</p>
            </>
          ) : tab === "wallet" ? (
            <BalanceOverview
              availableCents={0}
              pendingCents={0}
              lifetimeCents={0}
              actions={false}
            />
          ) : (
            <>
              <h3>Every update, in view.</h3>
              <EmptyState
                icon="activity"
                title="A fresh start."
                description="Confirmed rewards, pending activity and any reversals appear here. This sample account has no activity."
              />
            </>
          )}
        </div>
      </div>
      <p className="tour-disclosure">
        Illustrative empty account using Freearn interface components. No live
        activity, earnings or balances are shown.
      </p>
    </div>
  );
}
