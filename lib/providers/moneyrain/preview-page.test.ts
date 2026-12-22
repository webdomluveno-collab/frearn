import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MoneyRainPilotPage from "@/app/admin/moneyrain-pilot/page";
import { headers } from "next/headers";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("hidden preview"); } }));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: vi.fn(), isAdminEmail: vi.fn() }));

const previewHost = "deploy-preview-16--freearnofficial.netlify.app";
function setHost(host: string) {
  vi.mocked(headers).mockReturnValue(new Headers({host}) as unknown as ReturnType<typeof headers>);
}
function setUser(email: string | null) {
  vi.mocked(getSessionUser).mockResolvedValue(
    email ? {email} as NonNullable<Awaited<ReturnType<typeof getSessionUser>>> : null,
  );
  vi.mocked(isAdminEmail).mockReturnValue(email === "pilot-admin@example.test");
}

describe("MoneyRain admin preview entry point", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setHost(previewHost);
    setUser("pilot-admin@example.test");
  });
  it("is hidden outside the expected Netlify deploy-preview hosts, even for an administrator", async () => {
    for (const host of ["freearn.online", "freearnofficial.netlify.app", previewHost + ".example.test"]) {
      setHost(host);
      await expect(MoneyRainPilotPage()).rejects.toThrow("hidden preview");
    }
    expect(getSessionUser).not.toHaveBeenCalled();
  });
  it("denies signed-out and non-admin traffic", async () => {
    for (const user of [null, "regular@example.test"]) {
      setUser(user);
      await expect(MoneyRainPilotPage()).rejects.toThrow("hidden preview");
    }
  });
  it("renders the dry run for an admin on the deploy preview", async () => {
    const html = renderToStaticMarkup(await MoneyRainPilotPage());
    expect(html).toContain("Exact 50/50 split");
    expect(html).toContain("0.000035005");
    expect(html).toContain("duplicate");
    expect(html).toContain("No credits");
  });
});
