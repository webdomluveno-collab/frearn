import { it, expect } from "vitest";
import { buildAnnouncement } from "./announcement";
it.each([
  ["2026-12-10T22:59:59.999Z", "upcoming", 500],
  ["2026-12-10T23:00:00.000Z", "active", 500],
  ["2026-12-13T22:59:59.999Z", "active", 500],
  ["2026-12-13T23:00:00.000Z", "weekly", 1000],
])("uses exclusive Prague calendar boundaries %s", (time, phase, milestone) => {
  const p = buildAnnouncement(null, new Date(time));
  expect(p).toMatchObject({
    phase,
    milestone,
    available: false,
    serverTime: time,
  });
  expect(p).not.toHaveProperty("seats");
  expect(p).not.toHaveProperty("budget_cents");
});
it("never turns an announcement or past weekend into weekly availability", () => {
  const weekend = {
    ...buildAnnouncement(null, new Date("2026-12-11T12:00Z")),
    phase: "active" as const,
  };
  expect(
    buildAnnouncement(weekend, new Date("2026-12-14T12:00Z")).available,
  ).toBe(false);
  expect(
    buildAnnouncement(
      { milestone: 1000, cap: 4, terms: "Approved current terms" },
      new Date("2026-12-14T12:00Z"),
    ),
  ).toMatchObject({
    available: true,
    phase: "weekly",
    regularTerms: "Approved current terms",
  });
  expect(
    buildAnnouncement(
      { milestone: 500, cap: 1, terms: "Other campaign" },
      new Date("2026-12-14T12:00Z"),
    ).available,
  ).toBe(false);
});

it("accepts equivalent PostgREST timestamp formats for a real approved weekend", () => {
  const p = {
    ...buildAnnouncement(null, new Date("2026-12-11T12:00Z")),
    phase: "active" as const,
    start: "2026-12-10T23:00:00+00:00",
    end: "2026-12-13T23:00:00+00:00",
  };
  expect(buildAnnouncement(p, new Date("2026-12-11T12:00Z")).available).toBe(
    true,
  );
});
