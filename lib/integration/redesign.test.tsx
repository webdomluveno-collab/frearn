// @vitest-environment jsdom
import { mkdirSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(public)/page";
import {
  LoginForm,
  RegisterForm,
  ForgotForm,
  ResetPasswordForm,
} from "@/components/auth-forms";
import { ControlCenterView } from "@/components/admin/control-center-view";
import { UsersEarningsView } from "@/components/admin/users-earnings-view";

vi.mock("@/components/rewards/integrations",()=>import("./rewards-fixture"));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/client", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseBrowser: vi.fn(),
}));

function capture(name: string, html: string) {
  const dir = process.env.FREEARN_QA_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${name}.fragment.html`, html);
}

describe("redesign preserves public and account boundaries", () => {
  it("every landing fragment resolves and every earning category leads to the protected marketplace", async () => {
    const html = renderToStaticMarkup(await HomePage());
    const document = new DOMParser().parseFromString(html, "text/html");
    for (const link of document.querySelectorAll<HTMLAnchorElement>(
      'a[href^="#"]',
    )) {
      expect(
        document.getElementById(link.getAttribute("href")!.slice(1)),
      ).not.toBeNull();
    }
    for (const hash of ["surveys", "offers", "timewall"]) {
      expect(
        document.querySelector(`a[href="/dashboard/earn#${hash}"]`),
      ).not.toBeNull();
    }
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(html).not.toContain("guaranteed instant");
  });
  it("auth remains unavailable when services are disconnected and keeps password recovery links", () => {
    const login = renderToStaticMarkup(<LoginForm />);
    expect(login).toContain('href="/forgot-password"');
    expect(login).toContain('type="submit"');
    expect(login).toContain("disabled");
    capture("login", login);
    capture("register", renderToStaticMarkup(<RegisterForm />));
    capture("forgot-password", renderToStaticMarkup(<ForgotForm />));
    capture("reset-password", renderToStaticMarkup(<ResetPasswordForm />));
  });
  it("admin unavailable states never fabricate totals", () => {
    const center = renderToStaticMarkup(
      <ControlCenterView result={{ status: "unavailable" }} period="7" />,
    );
    const users = renderToStaticMarkup(
      <UsersEarningsView report={{ status: "unavailable" }} />,
    );
    expect(center).toContain("Not available");
    expect(center).not.toContain("$0.00");
    capture("admin-control-center", center);
    capture("admin-users", users);
  });
});
