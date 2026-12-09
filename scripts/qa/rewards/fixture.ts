import { DEFAULT_RULES, type RewardSummary } from "../../../lib/rewards/model";
const rules = {
  ...DEFAULT_RULES,
  enabled: true,
  budget_cents: 10000,
  leaderboard: true,
};
export const fixture: RewardSummary = {
  serverTime: "2026-12-09T12:00:00Z",
  period: {
    id: "period",
    start: "2026-12-06T23:00:00Z",
    end: "2026-12-13T23:00:00Z",
    settings: rules,
    paused: false,
    seats: 3,
  },
  entries: [
    {
      id: "entry",
      period_id: "period",
      start: "2026-12-06T23:00:00Z",
      end: "2026-12-13T23:00:00Z",
      settings: rules,
      confirmed_cents: 2450,
      pending_cents: 700,
      reconciled_cents: 1000,
      released: true,
      entitlements: [
        {
          id: "reward1",
          milestone: 1,
          claimed: false,
          disputed: false,
          stock: true,
        },
        {
          id: "reward2",
          milestone: 2,
          claimed: false,
          disputed: false,
          stock: true,
        },
      ],
    },
    {
      id: "old",
      period_id: "old-period",
      start: "2026-11-29T23:00:00Z",
      end: "2026-12-06T23:00:00Z",
      settings: rules,
      confirmed_cents: 1600,
      pending_cents: 0,
      reconciled_cents: 1600,
      released: true,
      entitlements: [
        {
          id: "oldgift",
          milestone: 1,
          claimed: true,
          disputed: false,
          stock: true,
        },
      ],
    },
  ],
  collection: [
    {
      id: "synthetic",
      entitlement: "oldgift",
      title: "A Short Hike · preview",
      appId: 1055540,
      artwork: null,
      region: "GLOBAL",
      instructions:
        "Synthetic preview. In production, activate your legitimate key using Steam → Games → Activate a Product on Steam.",
      claimed: "2026-12-05T13:00:00Z",
      week: "2026-11-29T23:00:00Z",
      milestone: 1000,
      reported: false,
      disputed: false,
    },
  ],
  member: { public_name: "Curious Otter", leaderboard: true },
  blocked: false,
  goals: [
    {
      id: "goal",
      name: "My next adventure",
      target_cents: 10000,
      icon: "game",
      progress: 4750,
    },
  ],
  leaderboard: [
    { rank: 1, name: "Sunny Fox", cents: 3820, milestones: 3, you: false },
    { rank: 2, name: "Curious Otter", cents: 2450, milestones: 2, you: true },
    { rank: 3, name: "Quiet Explorer", cents: 1920, milestones: 1, you: false },
  ],
  pool: [
    {
      title: "Synthetic sample game pool · no live inventory",
      app_id: null,
      artwork: null,
      region: "GLOBAL",
    },
  ],
  boards: [],
};
