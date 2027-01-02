// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { DailyGoal } from "@/components/fx/daily-goal";

afterEach(() => { cleanup(); localStorage.clear(); });

it("allows a personal target and keeps it separate by member", () => {
  const view = render(<DailyGoal earnedCents={65} preferenceKey="member-a"/>);
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("65");
  fireEvent.click(screen.getByRole("button", {name:"$0.50"}));
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
  expect(screen.getByText("Goal reached")).toBeTruthy();
  expect(localStorage.getItem("member-a")).toBe("50");
  view.rerender(<DailyGoal earnedCents={65} preferenceKey="member-b"/>);
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("65");
});
it("doesn't present unavailable earnings as zero", () => {
  render(<DailyGoal earnedCents={null} preferenceKey="member-a"/>);
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByText("Your confirmed earnings are temporarily unavailable.")).toBeTruthy();
});
