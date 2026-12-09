import { RewardsMarketing } from "@/components/rewards/integrations";
import {
  CommunitySection,
  PublicMobileMenu,
  TelegramLink,
} from "@/components/community";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/components/fx/brand";
import { Icon } from "@/components/fx/icon";
import { MotionRoot } from "@/components/fx/motion";
import { ActivityScene } from "@/components/fx/activity-scene";
import { ThemeControl } from "@/components/theme-controls";
import { DiscoveryExplorer } from "@/components/homepage/discovery";
import { ProductTour } from "@/components/homepage/product-tour";
import { PayoutSlider, PlannedLevels } from "@/components/homepage/experience";
import { NATIVE_CRYPTO_NAMES, PAYOUT_RULES } from "@/lib/withdrawals";
import { centsToUsd as money } from "@/lib/money";
import styles from "./home-redesign.module.css";
// Calendar announcements must be evaluated on each request, never frozen at build time.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Freearn | Earn Rewards from Surveys & Online Offers",
  description: `Earn money online with paid surveys and online rewards. Cash out from just ${money(PAYOUT_RULES.revolut.minimumCents)} with Revolut. Native CFX, RVN, 0G, IOTX and XNO survey rewards from ${money(PAYOUT_RULES.cfx.minimumCents)}. Other crypto from ${money(PAYOUT_RULES.sol.minimumCents)}. Manual review before every payout.`,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    title: "Freearn | Earn Rewards from Surveys & Online Offers",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "Freearn | Earn Rewards from Surveys & Online Offers",
  },
};
const minimum = money(PAYOUT_RULES.revolut.minimumCents);
const cryptoMinimum = money(PAYOUT_RULES.sol.minimumCents);
const nativeMinimum = money(PAYOUT_RULES.cfx.minimumCents);
const faqs = [
  [
    "What is the minimum withdrawal?",
    `Cash out from just ${minimum} with Revolut. Native ${NATIVE_CRYPTO_NAMES} withdrawals from ${nativeMinimum}. LTC, SOL and USDC withdrawals from ${cryptoMinimum}. Skrill requests from ${money(PAYOUT_RULES.skrill.minimumCents)}, with fees deducted from payout. Only confirmed, available rewards can be withdrawn. One active withdrawal request per account is allowed at a time.`,
  ],
  [
    "How fast are payouts processed?",
    "Revolut is our fastest payout option. Most requests are reviewed within approximately 1 hour; exceptional cases may take up to 3 days. These are estimates, not guaranteed payout times.",
  ],
  [
    "Which payout methods can I choose?",
    `Revolut / Revtag; native ${NATIVE_CRYPTO_NAMES}; Litecoin; SOL on Solana; USDC on Solana or BNB Smart Chain (BEP20); and Skrill are supported. PayPal is available only for historical withdrawals. Skrill fees are deducted from payout. Card payouts are coming soon. Check your wallet for availability.`,
  ],
  [
    "Do I need to pay anything?",
    "Creating an account is free. Read each offer’s conditions before starting: some offers may require a purchase or subscription. You choose which activities to take, and can stick to activities without a purchase requirement.",
  ],
  [
    "Can I use my phone?",
    "Yes, the experience is designed for phones and desktops. Some activities require a particular device, location or connection. Check the requirements before starting, whether you are at home, on a train or travelling.",
  ],
  [
    "Why do rewards vary?",
    "Providers set the rewards and conditions. Eligibility, location, device, survey length and offer milestones can all affect what you see. Completion must be confirmed; there is no guaranteed amount of earnings.",
  ],
  [
    "Are the 50–85% reward levels active?",
    "No. These are planned loyalty concepts. Shares, requirements and eligibility are still being designed. The calculator is an illustration, and no level changes your actual rewards or balance today.",
  ],
];

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "Freearn",
        url: "https://freearn.online",
        description:
          "Discover surveys and online offers. Rewards are verified, and withdrawals are manually reviewed.",
      },
      {
        "@type": "WebSite",
        name: "Freearn",
        url: "https://freearn.online",
        inLanguage: "en",
      },
    ],
  };
  return (
    <MotionRoot>
      <div className={styles.home}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <a className="skip-link" href="#home-main">
          Skip to content
        </a>
        <header className={styles.header}>
          <Brand />
          <nav aria-label="Public navigation">
            <a href="#discover">Discover</a>
            <a href="#why-freearn">Why Freearn?</a>
            <a href="#how-it-works">How it works</a>
            <a href="#withdrawals">Payouts</a>
          </nav>
          <div className={styles.headerActions}>
            <ThemeControl />
            <PublicMobileMenu />
            <Link href="/login" className={styles.login}>
              Log in
            </Link>
            <Link href="/register" className={styles.primary}>
              Let’s go <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </header>
        <main id="home-main">
          <section className={styles.hero} aria-labelledby="hero-title">
            <div className={styles.heroCopy}>
              <span className={`${styles.kicker} ${styles.heroEntrance}`}>
                A LITTLE CURIOSITY LOOKS GOOD ON YOU
              </span>
              <h1 id="hero-title">
                <span>FREE TIME.</span>
                <span>GOOD THINGS</span>
                <span className={styles.heroAccent}>
                  AHEAD<span aria-hidden="true">✦</span>
                </span>
              </h1>
              <p className={styles.heroEntrance}>
                Give your budget a boost. Earn extra alongside work, between
                classes, or whenever you have time—with paid surveys and more.
              </p>
              <div className={`${styles.heroActions} ${styles.heroEntrance}`}>
                <Link href="/register" className={styles.primary}>
                  Find your next thing <span aria-hidden="true">↗</span>
                </Link>
                <a href="#discover" className={styles.secondary}>
                  Show me around <span aria-hidden="true">↓</span>
                </a>
              </div>
              <p className={styles.heroFine}>
                <Icon name="check" size={15} />
                Free to join. Your pace. No guaranteed earnings.
              </p>
              <p className={styles.heroProof}>
                <strong>From {minimum} with Revolut.</strong>
                <a href="#withdrawals">See withdrawal conditions ↗</a>
              </p>
            </div>
            <div className={styles.heroComposition}>
              <div className={styles.heroScene} data-depth>
                <Image
                  src="/brand/survey-rewards-world.webp"
                  alt="Illustrated questionnaires, mint banknotes and golden coins"
                  width={1100}
                  height={1100}
                  priority
                  sizes="(max-width: 700px) 100vw, 52vw"
                  className={styles.heroImage}
                />
              </div>
              <span className={`${styles.heroSticker} ${styles.surveySticker}`}>
                <Icon name="survey" size={18} /> SHARE YOUR PERSPECTIVE
              </span>
              <span className={`${styles.heroSticker} ${styles.gameSticker}`}>
                <Icon name="wallet" size={21} /> YOUR TIME, EXTRA INCOME
              </span>
              <span className={styles.heroOrbit}>
                MADE FOR
                <br />
                <strong>YOUR MOMENTS.</strong>
                <span aria-hidden="true">↗</span>
              </span>
              <svg
                className={styles.heroScribble}
                viewBox="0 0 170 100"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5 32C40 1 124 1 113 40C103 78 46 58 76 41C100 26 145 38 160 84M143 78L161 87L164 67"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </section>
          <RewardsMarketing />
          <div className={styles.introStrip}>
            <span>
              YOUR TIME <i aria-hidden="true">✦</i> YOUR PICK{" "}
              <i aria-hidden="true">✦</i> YOUR REWARDS
            </span>
            <p>Surveys. Games. Offers. A little more possibility.</p>
            <a href="#discover" aria-label="Discover earning categories">
              ↓
            </a>
          </div>
          <section
            id="why-freearn"
            className={styles.why}
            aria-labelledby="why-title"
          >
            <div className={styles.whyHeading} data-reveal>
              <span className={styles.kicker}>
                01 / DIFFERENT DAYS. DIFFERENT POSSIBILITIES.
              </span>
              <h2 id="why-title">
                Your day isn’t
                <br />
                <span>one-size-fits-all.</span>
                <br />
                Neither are we.
              </h2>
              <p>
                A place to explore different ways to earn, know where your
                rewards stand, and decide what comes next. The choice stays with
                you.
              </p>
            </div>
            <div className={styles.whyCanvas} data-reveal>
              <div className={styles.whyChoice}>
                <span>THE BEAUTY OF A LITTLE CHOICE</span>
                <ActivityScene kind="surveys" />
                <strong>
                  Your opinion.
                  <br />
                  Your next possibility.
                </strong>
                <small>
                  Research partners, matched surveys.
                  <br />
                  See what fits your profile.
                </small>
              </div>
              <div className={styles.whySide}>
                <article>
                  <span aria-hidden="true">↗</span>
                  <h3>
                    More than one
                    <br />
                    way in.
                  </h3>
                  <p>
                    Surveys, games, offers and tasks through existing partners.
                    Pick what interests you.
                  </p>
                </article>
                <article>
                  <span aria-hidden="true">◎</span>
                  <h3>
                    Less guessing.
                    <br />
                    More clarity.
                  </h3>
                  <p>
                    Available, pending or reversed: your wallet and activity
                    keep the difference clear.
                  </p>
                </article>
              </div>
            </div>
          </section>
          <section
            id="discover"
            className={styles.discover}
            aria-labelledby="discover-title"
          >
            <div
              id="earn-anywhere"
              className={styles.discoveryHeading}
              data-reveal
            >
              <div>
                <span className={styles.kicker}>
                  02 / WHAT’S YOUR KIND OF REWARDING?
                </span>
                <h2 id="discover-title">
                  Follow your
                  <br />
                  <span>curiosity.</span>
                </h2>
              </div>
              <p>
                A quick opinion. A new game. A spare moment.
                <br />
                Get to know the possibilities, then choose your own.
              </p>
            </div>
            <div data-reveal>
              <DiscoveryExplorer />
            </div>
          </section>
          <section className={styles.showcase} aria-labelledby="showcase-title">
            <div className={styles.showcaseInner}>
              <div className={styles.showcaseCopy} data-reveal>
                <span className={styles.kicker}>
                  03 / A HOME FOR YOUR LITTLE WINS
                </span>
                <h2 id="showcase-title">
                  Your next thing.
                  <br />
                  All in one place.
                </h2>
                <p>
                  Discover opportunities. See what’s confirmed. Follow every
                  update. One clear view, from choosing an activity to planning
                  a withdrawal.
                </p>
                <div className={styles.showcasePointers}>
                  <span>
                    <i>01</i> Explore by activity
                  </span>
                  <span>
                    <i>02</i> See your balance clearly
                  </span>
                  <span>
                    <i>03</i> Keep the full history
                  </span>
                </div>
              </div>
              <div className={styles.showcaseProduct} data-reveal>
                <ProductTour />
              </div>
            </div>
          </section>
          <section
            id="how-it-works"
            className={styles.journey}
            aria-labelledby="how-title"
          >
            <div className={styles.journeyHeading} data-reveal>
              <span className={styles.kicker}>
                04 / FROM “LET’S SEE” TO YOUR NEXT MOVE
              </span>
              <h2 id="how-title">
                Good things start
                <br />
                <span>with a first step.</span>
              </h2>
              <Link href="/register" className={styles.secondary}>
                Make yourself at home <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <ol className={styles.journeySteps}>
              {[
                ["Make it yours", "Create your free Freearn account."],
                [
                  "Find your thing",
                  "Choose an activity. Check the reward, eligibility and requirements.",
                ],
                [
                  "Give it a go",
                  "Complete the activity according to the provider’s conditions.",
                ],
                [
                  "See it confirmed",
                  "Your provider verifies eligible rewards. Pending is not yet available.",
                ],
                [
                  "Take the next step",
                  "Request a withdrawal from available rewards, under the method’s conditions.",
                ],
              ].map(([title, text], i) => (
                <li
                  key={title}
                  data-reveal
                  style={
                    { "--reveal-delay": `${i * 65}ms` } as React.CSSProperties
                  }
                >
                  <span className={styles.stepNumber}>
                    0{i + 1}
                    <i aria-hidden="true">↗</i>
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </section>
          <section
            id="withdrawals"
            className={styles.trust}
            aria-labelledby="payout-title"
          >
            <div className={styles.trustInner}>
              <div className={styles.trustLead} data-reveal>
                <span className={styles.kicker}>
                  05 / EXCITING TO EARN. CLEAR TO WITHDRAW.
                </span>
                <h2 id="payout-title">
                  Small minimum.
                  <br />
                  No big mystery.
                </h2>
                <div className={styles.payoutNumber}>
                  <span>FROM</span>
                  <strong>{minimum}</strong>
                  <b>with Revolut</b>
                </div>
                <p>
                  Cash out from just {minimum} with Revolut. Confirmed,
                  available rewards only. Every request is manually reviewed.
                </p>
                <Link href="/register" className={styles.primary}>
                  Meet your next possibility <span aria-hidden="true">↗</span>
                </Link>
              </div>
              <div className={styles.trustDetails} data-reveal>
                <div className={styles.methodRow}>
                  <span className={styles.methodGlyph}>R</span>
                  <div>
                    <h3>Revolut / Revtag</h3>
                    <p>Revolut is our fastest option</p>
                  </div>
                  <strong>From {minimum}</strong>
                </div>
                <div className={styles.methodRow}>
                  <span className={styles.methodGlyph}>↗</span>
                  <div>
                    <h3>Native crypto</h3>
                    <p>{NATIVE_CRYPTO_NAMES}</p>
                  </div>
                  <strong>From {nativeMinimum}</strong>
                </div>
                <div className={styles.methodRow}>
                  <span className={styles.methodGlyph}>◎</span>
                  <div>
                    <h3>LTC, SOL, USDC & Skrill</h3>
                    <p>Check networks and fees in your wallet</p>
                  </div>
                  <strong>From {cryptoMinimum}</strong>
                </div>
                <p className={styles.payoutConditions}>
                  Native crypto withdrawals from {nativeMinimum}. LTC, SOL and
                  USDC from {cryptoMinimum}. Skrill from{" "}
                  {money(PAYOUT_RULES.skrill.minimumCents)}, with fees deducted
                  from payout. Card payouts · COMING SOON. Availability depends
                  on your account and region.
                </p>
                <div className={styles.trustLinks}>
                  <Link href="/contact">A real way to reach us ↗</Link>
                  <Link href="/terms">Read the conditions ↗</Link>
                  <Link href="/privacy">Understand your privacy ↗</Link>
                </div>
                <p className={styles.payoutConditions}>
                  Most requests are reviewed within approximately 1 hour;
                  exceptional cases may take up to 3 days. Timing is estimated,
                  not guaranteed.
                </p>
              </div>
            </div>
          </section>
          <section
            id="questions"
            className={styles.questions}
            aria-labelledby="faq-title"
          >
            <div data-reveal>
              <span className={styles.kicker}>06 / THE GOOD QUESTIONS</span>
              <h2 id="faq-title">
                Curious?
                <br />
                <span>Good.</span>
              </h2>
              <p>
                Here’s what’s worth knowing
                <br />
                before you dive in.
              </p>
              <Link href="/contact" className={styles.secondary}>
                Ask us something <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className={styles.faqs} data-reveal>
              {faqs.map(([q, a]) => (
                <details key={q}>
                  <summary>
                    {q}
                    <span aria-hidden="true">+</span>
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
          <CommunitySection />
          <section id="reward-levels" className={styles.future}>
            <details>
              <summary>
                On the drawing board: future reward levels{" "}
                <span aria-hidden="true">+</span>
              </summary>
              <p>
                Planned concepts, not active. These illustrations never change
                your actual rewards or balance. Requirements and shares are not
                final.
              </p>
              <div id="payout-preview">
                <PayoutSlider />
              </div>
              <PlannedLevels />
            </details>
          </section>
          <section className={styles.closing}>
            <div className={styles.closingTop}>
              <span>THE NEXT THING IS UP TO YOU</span>
              <span aria-hidden="true">↗</span>
            </div>
            <div className={styles.closingCopy} data-reveal>
              <h2>
                A LITTLE CURIOUS?
                <br />
                <span>THAT’S A GOOD START.</span>
              </h2>
              <Link href="/register" className={styles.closingAction}>
                Let’s see what’s out there<span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className={styles.closingFoot}>
              <span>FREE TO JOIN. EASY TO EXPLORE.</span>
              <p>Activities vary. Earnings are not guaranteed.</p>
            </div>
          </section>
        </main>
        <footer className={styles.footer}>
          <div>
            <Brand />
            <p>Your time. Your pick. Your rewards.</p>
          </div>
          <nav aria-label="Footer navigation">
            <TelegramLink>Telegram community</TelegramLink>
            <Link href="/faq">FAQ</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/earn-money-online-india">Earn in India</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
          <span>© {new Date().getFullYear()} Freearn</span>
        </footer>
      </div>
    </MotionRoot>
  );
}
