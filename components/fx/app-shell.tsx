"use client";

import Link from "next/link";
import rewardsNavigation from "../rewards/navigation.module.css";
import { TelegramLink } from "../community";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { MotionRoot } from "./motion";
import { ThemeControl } from "../theme-controls";
import { Icon, type IconName } from "./icon";
import { TallyMark } from "./tally";
import { Brand } from "./brand";
import { SignOutButton } from "../sign-out-button";
import { centsToUsd } from "@/lib/money";

const navigation: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/dashboard/earn", label: "Earn", icon: "spark" },
  { href: "/dashboard/wallet", label: "Wallet", icon: "wallet" },
  { href: "/dashboard/transactions", label: "Activity", icon: "activity" },
  { href: "/dashboard/settings", label: "Settings", icon: "settings" },
];

export function FxAppShell({
  children,
  email,
  initial,
  availableCents,
  rewardsEnabled = false,
}: {
  children: React.ReactNode;
  email: string;
  initial: string;
  availableCents: number;
  rewardsEnabled?: boolean;
}) {
  const links = rewardsEnabled ? [...navigation.slice(0, 2), { href: "/dashboard/rewards", label: "Rewards", icon: "gift" as IconName }, ...navigation.slice(2)] : navigation;
  const path = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const allLinks = [
    ...links,
    {
      href: "/dashboard/profile",
      label: "Profile",
      icon: "settings" as IconName,
    },
  ];
  const current =
    allLinks.find((item) => path === item.href) ??
    allLinks.find(
      (item) => item.href !== "/dashboard" && path.startsWith(`${item.href}/`),
    ) ??
    navigation[0];
  const isActive = (href: string) =>
    path === href || (href !== "/dashboard" && path.startsWith(`${href}/`));

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-caption">YOUR NEXT THING STARTS HERE</div>
        <nav aria-label="Main navigation" className="side-nav">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={isActive(item.href) ? "nav-link active" : "nav-link"}
              aria-current={isActive(item.href) ? "page" : undefined}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-community">
          <span className="eyebrow">Community</span>
          <TelegramLink>Telegram</TelegramLink>
        </div>
        <div className="sidebar-bottom">
          <nav aria-label="Account navigation">
            <Link
              href="/dashboard/profile"
              className={`nav-link ${isActive("/dashboard/profile") ? "active" : ""}`}
              aria-current={isActive("/dashboard/profile") ? "page" : undefined}
            >
              <Icon name="settings" />
              Profile
            </Link>
            <SignOutButton />
          </nav>
          <div className="sidebar-note">
            <TallyMark size={27} className="tiny-spark" />
            <span>
              A little curious?
              <br />
              You’re in the right place.
            </span>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="app-header">
          <div className="breadcrumb">
            <span>My Freearn</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{current?.label ?? "Dashboard"}</strong>
          </div>
          <form
            className="header-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(
                `/dashboard/transactions?q=${encodeURIComponent(search)}`,
              );
            }}
          >
            <Icon name="search" size={18} />
            <input
              aria-label="Search activity"
              placeholder="Search your activity"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
          <div className="header-actions">
            <ThemeControl />
            <Link href="/dashboard/wallet" className="mobile-balance">
              <Icon name="wallet" size={16} />
              <span>{centsToUsd(availableCents)}</span>
            </Link>
            <details className="account-menu">
              <summary aria-label="Account menu" className="avatar">
                {initial}
              </summary>
              <div className="account-menu-panel">
                <span className="eyebrow">YOUR ACCOUNT</span>
                <p>{email}</p>
                <Link className="nav-link" href="/dashboard/profile">
                  <Icon name="settings" />
                  Profile
                </Link>
                <Link className="nav-link" href="/dashboard/settings">
                  <Icon name="lock" />
                  Settings
                </Link>
                <SignOutButton />
              </div>
            </details>
          </div>
        </header>
        <main id="main" className="main-content" tabIndex={-1}>
          <MotionRoot key={path} control={false}>
            {children}
          </MotionRoot>
          <footer className="app-footer">
            <span>Freearn · Your time. Your pick. Your rewards.</span>
            <span>
              <TelegramLink>Telegram</TelegramLink>
              USD <span className="footer-divider">·</span>{" "}
              <Link href="/contact">Need a hand?</Link>
            </span>
          </footer>
        </main>
      </div>
      <nav className={`mobile-nav ${rewardsEnabled ? rewardsNavigation.dock : ""}`} aria-label="Mobile navigation">
        {links.filter(item => !rewardsEnabled || item.href !== "/dashboard/settings").map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={isActive(item.href) ? "active" : ""}
            aria-current={isActive(item.href) ? "page" : undefined}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        ))}
        <details className="mobile-community-menu">
          <summary>
            <span aria-hidden="true">☰</span>
            <span>Community</span>
          </summary>
          <div className="mobile-community-panel">
            {rewardsEnabled && <Link href="/dashboard/settings">Settings</Link>}
            <strong>Community</strong>
            <TelegramLink>Telegram</TelegramLink>
          </div>
        </details>
      </nav>
    </div>
  );
}
