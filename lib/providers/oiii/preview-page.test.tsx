import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import OiiiPreviewPage from "@/app/admin/oiii-preview/page";

const example = vi.hoisted(() => ({
  host: "deploy-preview-123--freearn.netlify.app",
  getUser: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: () => new Headers({ host: example.host }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("Not found"); },
}));
vi.mock("@/lib/auth/server", () => ({
  getSessionUser: example.getUser,
  isAdminEmail: (email: string | null) => email === "admin@example.invalid",
}));

function configure() {
  vi.stubEnv("OIII_PREVIEW_ENABLED", "true");
  vi.stubEnv("OIII_PREVIEW_ORIGIN", "https://" + example.host);
  vi.stubEnv("OIII_PLACEMENT_KEY", "synthetic-placement");
  vi.stubEnv("OIII_POSTBACK_SECRET", "synthetic-test-secret");
}
afterEach(() => {
  vi.unstubAllEnvs();
  example.getUser.mockReset();
});

describe("Oiii preview page", () => {
  it.each([null, { id: "ordinary-user-id", email: "member@example.invalid" }])(
    "does not render a wall for an unauthenticated or non-admin session (%j)",
    async (user) => {
      configure();
      example.getUser.mockResolvedValue(user);
      await expect(OiiiPreviewPage()).rejects.toThrow("Not found");
    }
  );

  it("shows a pseudonymous link to an allowlisted admin without exposing secrets", async () => {
    configure();
    example.getUser.mockResolvedValue({ id: "real-admin-id", email: "admin@example.invalid" });
    const output = renderToStaticMarkup(await OiiiPreviewPage());
    expect(output).toContain("https://oiii.si/offerwall/synthetic-placement/preview_");
    expect(output).not.toContain("real-admin-id");
    expect(output).not.toContain("synthetic-test-secret");
    expect(output).not.toContain("admin@example.invalid");
  });
});
