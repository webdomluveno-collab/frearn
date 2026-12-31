// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect } from "react";
const m = vi.hoisted(() => {
  // Public synthetic test key. No real service or real user account.
  process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY = "test-site-key";
  return { push:vi.fn(),refresh:vi.fn(), signUp:vi.fn(),signInWithPassword:vi.fn(),resetPasswordForEmail:vi.fn(), widget:vi.fn(), unmount:vi.fn() };
});
vi.mock("next/navigation",()=>({useRouter:()=>({push:m.push,refresh:m.refresh})}));
vi.mock("@/lib/auth/client",()=>({isSupabaseConfigured:()=>true,getSupabaseBrowser:()=>({auth:m})}));
vi.mock("@hcaptcha/react-hcaptcha",()=>({default:function MockHCaptcha(props:{onReady:()=>void;onVerify:(token:string,ekey:string)=>void;onExpire:()=>void;onError:(error:string)=>void;onChalExpired:()=>void}){m.widget(props);useEffect(()=>{props.onReady();return()=>{m.unmount();};},[props.onReady]);return null;}}));
import { LoginForm, RegisterForm, ForgotForm } from "@/components/auth-forms";
beforeEach(()=>{cleanup();vi.clearAllMocks();});
afterEach(()=>cleanup());
function input(label:string,value:string){fireEvent.change(screen.getByLabelText(label,{exact:true}),{target:{value}})}
function submit(button:string){fireEvent.submit(screen.getByRole("button",{name:button}).closest("form")!)}
function solve(token="synthetic-captcha-token"){
  act(()=>{m.widget.mock.calls.at(-1)?.[0].onVerify(token,"fixture-ekey");});
}
describe("hCaptcha authentication flows",()=>{
  it("registration needs both true age declaration and CAPTCHA, sends them to Supabase",async()=>{
    m.signUp.mockResolvedValue({data:{session:null},error:null});
    render(<RegisterForm/>);input("Email address","new@example.invalid");input("Password","testpassword");fireEvent.change(screen.getByLabelText("Country"),{target:{value:"CZ"}});fireEvent.click(screen.getByRole("checkbox",{name:/I accept/}));
    expect(screen.getByRole("button",{name:"Create account"})).toBeDisabled();
    submit("Create account");expect(m.signUp).not.toHaveBeenCalled();
    solve();expect(screen.getByRole("button",{name:"Create account"})).toBeDisabled();
    submit("Create account");expect(m.signUp).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox",{name:/at least 18/}));
    expect(screen.getByRole("button",{name:"Create account"})).toBeEnabled();
    submit("Create account");await screen.findByRole("heading",{name:"Check your email"});
    expect(m.signUp).toHaveBeenCalledWith(expect.objectContaining({options:expect.objectContaining({captchaToken:"synthetic-captcha-token",data:{country:"CZ",age_confirmed_18_plus:true}})}));
  });
  it("login consumes CAPTCHA; failure requires a new token",async()=>{
    m.signInWithPassword.mockResolvedValue({error:{message:"Invalid credentials"}});
    render(<LoginForm/>);input("Email address","member@example.invalid");input("Password","examplepassword");
    expect(screen.getByRole("button",{name:"Log in"})).toBeDisabled();solve();submit("Log in");
    await waitFor(()=>expect(m.signInWithPassword).toHaveBeenCalledWith(expect.objectContaining({options:{captchaToken:"synthetic-captcha-token"}})));
    await waitFor(()=>expect(screen.getByRole("button",{name:"Log in"})).toBeDisabled());
    expect(m.unmount).toHaveBeenCalled();
  });
  it("expired CAPTCHA clears the token and blocks password recovery",async()=>{
    m.resetPasswordForEmail.mockResolvedValue({error:null});
    render(<ForgotForm/>);input("Email address","member@example.invalid");solve();
    act(()=>{m.widget.mock.calls.at(-1)?.[0].onExpire();});
    expect(screen.getByRole("button",{name:"Send reset link"})).toBeDisabled();
    submit("Send reset link");expect(m.resetPasswordForEmail).not.toHaveBeenCalled();
    solve("new-token");submit("Send reset link");
    await waitFor(()=>expect(m.resetPasswordForEmail).toHaveBeenCalledWith("member@example.invalid",expect.objectContaining({captchaToken:"new-token"})));
  });
});
