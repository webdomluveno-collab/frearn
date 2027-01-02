// @vitest-environment jsdom
import { render, screen, act, cleanup } from "@testing-library/react";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { LaunchBanner } from "@/components/rewards/launch-banner";
import {
  LAUNCH_START,
  LAUNCH_END,
  INTRO_TERMS,
  type LaunchPromotion,
} from "./launch";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));
const campaign: LaunchPromotion = {
  name: "Grand Opening",
  start: LAUNCH_START,
  end: LAUNCH_END,
  phase: "upcoming",
  serverTime: "2026-12-10T22:59:58.000Z",
  milestone: 500,
  cap: 1,
  terms: INTRO_TERMS,
  regularTerms: "Regular fixture terms",
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it("uses server clock plus monotonic elapsed time despite a wrong device date", () => {
  let clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.setSystemTime(new Date("2038-01-01"));
  const boundary = vi.fn();
  render(
    <LaunchBanner campaign={campaign} onBoundary={boundary} heading="h1" />,
  );
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Weekly Rewards");
  expect(screen.getByText("Participation is currently closed")).toBeInTheDocument();
  expect(screen.queryByText("02")).not.toBeInTheDocument();
  clock = 1000;
  act(() => vi.advanceTimersByTime(1000));
  expect(boundary).not.toHaveBeenCalled();
  expect(screen.getByText("Participation is currently closed")).toBeInTheDocument();
  clock = 2000;
  act(() => vi.advanceTimersByTime(1000));
  expect(boundary).toHaveBeenCalledTimes(1);
  clock = 5000;
  act(() => vi.advanceTimersByTime(3000));
  expect(boundary).toHaveBeenCalledTimes(1);
});
it("switches the countdown target to Monday for an active weekend and discloses friendly terms without stock or capacity", () => {
  vi.spyOn(performance, "now").mockReturnValue(0);
  render(
    <LaunchBanner
      campaign={{
        ...campaign,
        phase: "active",
        serverTime: "2026-12-13T22:59:58Z",
      }}
      onBoundary={vi.fn()}
    />,
  );
  expect(screen.getByText("The weekend ends in")).toBeInTheDocument();
  expect(screen.getByText("02")).toBeInTheDocument();
  expect(
    screen.getByText("Keep all your normal earnings. Games are extra rewards."),
  ).toBeInTheDocument();
  expect(
    screen.queryByText(
      /funded places|remaining slots|keys in stock|reconciliation/i,
    ),
  ).not.toBeInTheDocument();
  expect(screen.getByText(INTRO_TERMS)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Explore Rewards/ })).toHaveAttribute(
    "href",
    "/dashboard/rewards",
  );
});

it("does not promise a new $10 milestone at Monday without a confirmed refresh", () => {
  let clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  const boundary = vi.fn();
  render(
    <LaunchBanner
      campaign={{
        ...campaign,
        phase: "active",
        serverTime: "2026-12-13T22:59:59Z",
      }}
      onBoundary={boundary}
    />,
  );
  expect(screen.getByRole("heading")).toHaveTextContent("Earn $5.");
  clock = 1000;
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByRole("heading")).toHaveTextContent("Weekly Rewards");
  expect(screen.queryByText("Earn $10.")).not.toBeInTheDocument();
  expect(screen.queryByText(/Starts Friday/)).not.toBeInTheDocument();
  expect(
    screen.getByText("Participation is currently closed"),
  ).toBeInTheDocument();
  expect(boundary).toHaveBeenCalledTimes(1);
});
