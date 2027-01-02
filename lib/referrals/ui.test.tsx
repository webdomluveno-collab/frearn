// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ReferralsView } from "@/components/referrals-view";
import { RegisterForm } from "@/components/auth-forms";

const m = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), signUp: vi.fn() }));
vi.mock("next/navigation",()=>({useRouter:()=>({push:m.push,refresh:m.refresh})}));
vi.mock("@/lib/auth/client",()=>({isSupabaseConfigured:()=>true,getSupabaseBrowser:()=>({auth:m})}));
const token = "ab".repeat(16);
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("NEXT_PUBLIC_HCAPTCHA_SITE_KEY","");});
afterEach(()=>{ cleanup(); vi.unstubAllEnvs(); });

it("disabled referral page exposes no invite, and calculator is illustrative",()=>{
  render(<ReferralsView overview={{enabled:false}}/>);
  expect(screen.queryByRole("button",{name:"Copy link"})).not.toBeInTheDocument();
  expect(screen.getByText(/Invitations and milestone rewards are disabled/)).toBeVisible();
  expect(screen.getByText("$1.00")).toBeVisible();
  fireEvent.change(screen.getByRole("slider"),{target:{value:"100"}});
  expect(screen.getByText("$5.00")).toBeVisible();
  expect(screen.getByText(/hypothetical total only/)).toBeVisible();
});

it("enabled attribution shows aggregate but no claim of live money",()=>{
  render(<ReferralsView overview={{enabled:true,inviteLink:"https://freearn.online/register?ref="+token,registrations:3}}/>);
  expect(screen.getByLabelText("Your personal invitation link")).toHaveValue("https://freearn.online/register?ref="+token);
  expect(screen.getByText("3")).toBeVisible();
  expect(screen.getByText(/No financial rewards accrue/)).toBeVisible();
});

it("signup forwards the server-provided referral hint without changing age or country fields", async()=>{
  m.signUp.mockResolvedValue({data:{session:null},error:null});
  render(<RegisterForm referralCode={token}/>);
  expect(screen.getByRole("link",{name:"Create account"})).toHaveAttribute("href","/register?ref="+token);
  expect(screen.getByText(/Invitation link detected/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Email address"),{target:{value:"invited@example.invalid"}});
  fireEvent.change(screen.getByLabelText("Password",{exact:true}),{target:{value:"testpassword"}});
  fireEvent.change(screen.getByLabelText("Country"),{target:{value:"CZ"}});
  fireEvent.click(screen.getByRole("checkbox",{name:/I accept/}));
  fireEvent.click(screen.getByRole("checkbox",{name:/at least 18/}));
  fireEvent.submit(screen.getByRole("button",{name:"Create account"}).closest("form")!);
  await waitFor(()=>expect(m.signUp).toHaveBeenCalledWith(expect.objectContaining({options:expect.objectContaining({data:{country:"CZ",age_confirmed_18_plus:true,referral_code:token}})})));
});
