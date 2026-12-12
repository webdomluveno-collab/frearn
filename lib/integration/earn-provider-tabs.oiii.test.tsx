// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EarnProviderTabs } from "@/components/earn-provider-tabs";

vi.mock("@/components/cpx-survey-wall", () => ({ CpxSurveyWall: () => null }));
vi.mock("@/components/theoremreach-wall", () => ({ TheoremreachWall: () => null }));
vi.mock("@/components/timewall-wall", () => ({ TimewallWall: () => null }));
vi.mock("@/components/offerwallgg-preview", () => ({ OfferwallggPreview: () => null }));

afterEach(() => { cleanup(); window.history.replaceState(null, "", "/"); });

it("leaves direct TimeWall available without exposing unconfigured Oiii", () => {
  render(<EarnProviderTabs cpxLive={false} />);
  expect(screen.getByRole("tab", {name: "TimeWall"})).toBeTruthy();
  expect(screen.queryByRole("tab", {name: "Oiii Surveys"})).toBeNull();
});

it("opens the Oiii panel and its server-side launcher independently of TimeWall", () => {
  render(<EarnProviderTabs cpxLive={false} oiiiLive />);
  fireEvent.click(screen.getByRole("tab", {name:"Oiii Surveys"}));
  expect(window.location.hash).toBe("#oiii");
  expect(screen.getByRole("link", {name:"Open Oiii Surveys"}).getAttribute("href")).toBe("/api/providers/oiii/wall");
  fireEvent.click(screen.getByRole("tab", {name:"TimeWall"}));
  expect(window.location.hash).toBe("#timewall");
  expect(screen.queryByRole("link", {name:"Open Oiii Surveys"})).toBeNull();
});
