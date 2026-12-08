// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { DiscoveryExplorer } from "@/components/homepage/discovery";
import { ProductTour } from "@/components/homepage/product-tour";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("consumer discovery keeps account and financial boundaries", () => {
  it("category tabs support arrows and keep a matching labeled panel", () => {
    render(<DiscoveryExplorer />);
    const tabs = within(
      screen.getByRole("tablist", { name: "Explore earning categories" }),
    );
    const first = tabs.getByRole("tab", { name: /Surveys/ });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    const games = tabs.getByRole("tab", { name: /Games & offers/ });
    expect(games).toHaveFocus();
    expect(games).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute(
      "aria-labelledby",
      games.id,
    );
    expect(
      within(screen.getByRole("tabpanel")).getByRole("link", {
        name: /Explore games/,
      }),
    ).toHaveAttribute("href", "/dashboard/earn#offers");
    fireEvent.keyDown(games, { key: "End" });
    expect(tabs.getByRole("tab", { name: /Paid ads/ })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent(
      "Available only when enabled",
    );
  });
  it("public tour uses an empty balance and never calls a backend or renders a financial submit", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    render(<ProductTour />);
    const nav = within(
      screen.getByRole("navigation", { name: "Product tour screens" }),
    );
    fireEvent.click(nav.getByRole("button", { name: /Wallet/ }));
    expect(screen.getAllByText("$0.00")).toHaveLength(3);
    expect(
      screen.queryByRole("button", { name: /Withdraw|Confirm|Submit/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(nav.getByRole("button", { name: /Activity/ }));
    expect(
      screen.getByText(/This sample account has no activity/),
    ).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});
