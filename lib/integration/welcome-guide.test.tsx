// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { WelcomeGuide } from "@/components/fx/welcome-guide";
import { PAYOUT_RULES, NATIVE_CRYPTO_NAMES } from "@/lib/withdrawals";
import { centsToUsd } from "@/lib/money";

const keyA = "freearn:welcome:v1:anon-account-a";
const keyB = "freearn:welcome:v1:anon-account-b";

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

describe("first-time dashboard welcome guide", () => {
  it("shows three steps, real dashboard links and method-specific payout minimums without promising rewards", () => {
    render(<WelcomeGuide preferenceKey={keyA} />);
    expect(screen.getByRole("region", { name: "Make yourself at home." })).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Explore Earn" })).toHaveAttribute("href", "/dashboard/earn");
    expect(screen.getByRole("link", { name: "See transactions" })).toHaveAttribute("href", "/dashboard/transactions");
    expect(screen.getByRole("link", { name: "Open your wallet" })).toHaveAttribute("href", "/dashboard/wallet");
    expect(screen.getByText(/minimums:/i)).toHaveTextContent(centsToUsd(PAYOUT_RULES.revolut.minimumCents));
    expect(screen.getByText(/minimums:/i)).toHaveTextContent(centsToUsd(PAYOUT_RULES.sol.minimumCents));
    expect(screen.getByText(/minimums:/i)).toHaveTextContent(NATIVE_CRYPTO_NAMES);
    expect(screen.getByText(/withdrawals are reviewed manually/i)).toBeVisible();
    expect(screen.getByText(/unconfirmed or rejected activities do not count/i)).toBeVisible();
  });

  it("persists a dismissal only for the current account and restores it on remount", () => {
    const view = render(<WelcomeGuide preferenceKey={keyA} />);
    fireEvent.click(screen.getByRole("button", { name: "Hide welcome guide" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(localStorage.getItem(keyA)).toBe("dismissed");
    view.unmount();
    const next = render(<WelcomeGuide preferenceKey={keyA} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    next.rerender(<WelcomeGuide preferenceKey={keyB} />);
    expect(screen.getByRole("region")).toBeVisible();
    expect(localStorage.getItem(keyB)).toBeNull();
  });

  it("remains useful and dismissible when this browser denies localStorage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Unavailable"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Unavailable"); });
    render(<WelcomeGuide preferenceKey={keyA} />);
    expect(screen.getByRole("region")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Hide welcome guide" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
