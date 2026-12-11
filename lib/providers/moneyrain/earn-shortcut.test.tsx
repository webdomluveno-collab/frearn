// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EarnProviderTabs } from "@/components/earn-provider-tabs";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", window.location.pathname);
});

describe("MoneyRain Earn shortcut", () => {
  it("does not promote MoneyRain when the server does not offer it", () => {
    render(<EarnProviderTabs cpxLive={false} />);
    expect(screen.queryByRole("button", { name: "See paid ads" })).not.toBeInTheDocument();
  });

  it("keeps Surveys first and opens the existing Paid ads tab on demand", () => {
    render(<EarnProviderTabs cpxLive={false} moneyRainLive />);
    expect(screen.getByRole("tab", { name: "Surveys" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("button", { name: "See paid ads" }));
    const tab = screen.getByRole("tab", { name: "Paid ads" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(tab).toHaveFocus();
    expect(window.location.hash).toBe("#paid-ads");
    expect(screen.getByRole("link", { name: "Browse ads on MoneyRain" }))
      .toHaveAttribute("href", "/api/providers/moneyrain/wall");
    expect(screen.queryByRole("button", { name: "See paid ads" })).not.toBeInTheDocument();
  });
});
