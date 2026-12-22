// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { RecentRewards } from "./latest-rewards";
import { LatestRewards } from "@/components/admin/latest-rewards";
const data: RecentRewards = { status: "ready", unavailable: [], rows: [
  { id: "tw", provider: "timewall", recordedAt: "2026-12-22T16:23:19.812Z", kind: "Offer / task reward", gross: "6.56", member: "4.60", currency: "USD" },
  { id: "cpx", provider: "cpx", recordedAt: "2026-12-22T15:24:33Z", kind: "Survey reward", gross: "1.04", member: "0.52", currency: "USD" },
] };
afterEach(cleanup);
it("opens with every provider and filters by provider without a reload", () => {
  render(<LatestRewards result={data}/>);
  expect(screen.getByText("$6.56")).toBeTruthy(); expect(screen.getByText("$0.52")).toBeTruthy();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "timewall" } });
  expect(screen.getByText("$4.60")).toBeTruthy(); expect(screen.queryByText("$0.52")).toBeNull();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "all" } });
  expect(screen.getByText("$0.52")).toBeTruthy();
});
