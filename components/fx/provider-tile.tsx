import type { CpxTrafficStatus } from "@/lib/providers/cpx-availability";
import { Icon, type IconName } from "./icon";

export type ProviderTileKey = "surveys" | "timewall" | "theoremreach" | "offerwallgg" | "moneyrain" | "oiii";
export type ProviderTileStatus = "explore" | "paused" | "limited" | "preview" | "unavailable";
type ProviderMeta = { label: string; detail: string; icon: IconName; color: string };
const info: Record<ProviderTileKey, ProviderMeta> = {
  surveys: { label: "CPX Research", detail: "Paid surveys", icon: "survey", color: "cpx" },
  timewall: { label: "TimeWall", detail: "Surveys, games & tasks", icon: "clock", color: "timewall" },
  theoremreach: { label: "TheoremReach", detail: "Paid surveys", icon: "check", color: "theoremreach" },
  offerwallgg: { label: "Offerwall.GG", detail: "Surveys, offers & games", icon: "game", color: "offerwallgg" },
  moneyrain: { label: "MoneyRain", detail: "Paid ads & hourly rewards", icon: "activity", color: "moneyrain" },
  oiii: { label: "Oiii Surveys", detail: "Surveys & offers", icon: "task", color: "oiii" },
};
const statusLabels: Record<ProviderTileStatus, string> = {
  explore: "Explore",
  paused: "Temporarily paused",
  limited: "Access varies",
  preview: "Admin preview",
  unavailable: "Unavailable",
};
export function cpxTileStatus(status: CpxTrafficStatus): ProviderTileStatus {
  return status === "active" ? "explore" : status === "paused" ? "paused" : "unavailable";
}

/** Original activity symbols and plain provider names—not third-party logos. */
export function ProviderTileContent({ provider, status = "explore", title, detail }: {
  provider: ProviderTileKey; status?: ProviderTileStatus; title?: string; detail?: string;
}) {
  const meta = info[provider];
  return <>
    <span className={`provider-tile-mark provider-tile-${meta.color}`} aria-hidden="true">
      <Icon name={meta.icon} size={29} />
      <span>{title ?? meta.label}</span>
    </span>
    <span className="provider-tile-copy">
      <strong>{title ?? meta.label}</strong>
      <small>{detail ?? meta.detail}</small>
      <span className={`provider-tile-status provider-tile-status-${status}`}>{statusLabels[status]}</span>
    </span>
  </>;
}
