import type { FractionalReward } from "@/lib/wallet/fractional";

export function FractionalRewards({ rewards }: { rewards: readonly FractionalReward[] }) {
  if (!rewards.length) return null;
  return (
    <div className="fractional-rewards">
      <strong>Rewards below one cent</strong>
      <dl>
        {rewards.map(({ provider, amount }) => (
          <div key={provider}>
            <dt>{provider}</dt>
            <dd>{provider === "MoneyRain" ? `${amount} USDT` : `$${amount}`}</dd>
          </div>
        ))}
      </dl>
      <small>Each provider’s reward adds to your balance once it reaches a full cent.</small>
    </div>
  );
}
