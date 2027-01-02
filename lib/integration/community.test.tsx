// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "@/app/(public)/page";
import { Footer } from "@/components/footer";
import { FxAppShell } from "@/components/fx/app-shell";
import { CommunityInvitation } from "@/components/community-invitation";
import { TELEGRAM_COMMUNITY_URL } from "@/components/community";

vi.mock("@/components/rewards/integrations",()=>import("./rewards-fixture"));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/lib/auth/client", () => ({ getSupabaseBrowser: vi.fn() }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("official community links and local dismissal", () => {
  it("homepage, shared footer and app shell use only the official new-tab URL", async () => {
    const html = renderToStaticMarkup(
      <>
        {await HomePage()}
        <Footer />
        <FxAppShell
          email="fixture@example.invalid"
          initial="F"
          availableCents={0}
        >
          <CommunityInvitation />
        </FxAppShell>
      </>,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    const links = [
      ...doc.querySelectorAll<HTMLAnchorElement>('a[href*="t.me/"]'),
    ];
    expect(links.length).toBeGreaterThanOrEqual(7);
    for (const link of links) {
      expect(link.getAttribute("href")).toBe(TELEGRAM_COMMUNITY_URL);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
      expect(link.getAttribute("rel")).toContain("noreferrer");
    }
    expect(doc.querySelector("#community-title")?.textContent).toBe(
      "More than rewards.A community.",
    );
    const mobile = doc.querySelector(".mobile-community-menu");
    expect(mobile?.querySelector("summary")?.textContent).toContain(
      "Community",
    );
    expect(mobile?.querySelector("a")?.href).toBe(TELEGRAM_COMMUNITY_URL);
  });
  it("dismissal persists on this browser without backend requests and preserves focus", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const view = render(
      <main tabIndex={-1}>
        <CommunityInvitation />
      </main>,
    );
    const invitation = screen.getByRole("region", {
      name: "Freearn community invitation",
    });
    const dismiss = within(invitation).getByRole("button", {
      name: "Dismiss community invitation",
    });
    dismiss.focus();
    fireEvent.click(dismiss);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(document.activeElement?.tagName).toBe("MAIN");
    view.unmount();
    render(<CommunityInvitation />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("can still be dismissed when browser storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw Error("blocked");
    });
    render(<CommunityInvitation />);
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss community invitation" }),
    );
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
