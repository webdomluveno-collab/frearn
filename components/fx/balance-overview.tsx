import { ButtonLink } from "./primitives";
import { Icon } from "./icon";
import { centsToUsd } from "@/lib/money";
import { FractionalRewards } from "./fractional-rewards";
import type { FractionalReward } from "@/lib/wallet/fractional";
import { siteConfig } from "@/config/site";
import { VerifiedAmount } from "./motion";

/** Shared production presenter. Server ledger inputs are the only financial authority. */
export function BalanceOverview({
  availableCents,
  pendingCents,
  lifetimeCents,
  actions = true,
  fractionalRewards = [],
}: {
  availableCents: number;
  pendingCents: number;
  lifetimeCents: number;
  actions?: boolean;
  fractionalRewards?: FractionalReward[];
}) {
  return (
    <section className="member-balance" aria-label="Your balances">
      <div className="member-balance-top">
        <span>
          <Icon name="wallet" size={17} />
          Available to withdraw
        </span>
        <span>USD</span>
      </div>
      <strong className="member-balance-value">
        <VerifiedAmount value={availableCents}>
          {centsToUsd(availableCents)}
        </VerifiedAmount>
      </strong>
      <p>Confirmed rewards. Your next move.</p>
      <FractionalRewards rewards={fractionalRewards} />
      {actions && (
        <ButtonLink href="/dashboard/wallet">
          {availableCents < siteConfig.withdrawalsFromCents
            ? `Withdraw from ${centsToUsd(siteConfig.withdrawalsFromCents)}`
            : "Withdraw rewards"}
          <Icon name="external" size={17} />
        </ButtonLink>
      )}
      <dl className="member-balance-breakdown">
        <div>
          <dt>
            <i className="pending-dot" />
            Pending
          </dt>
          <dd>
            {centsToUsd(pendingCents)}
            <span>Awaiting confirmation</span>
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="reward" size={13} />
            Lifetime
          </dt>
          <dd>
            {centsToUsd(lifetimeCents)}
            <span>Confirmed over time</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
