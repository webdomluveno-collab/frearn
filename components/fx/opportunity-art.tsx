export type FxArtKind =
  "orbit" | "survey" | "garden" | "task" | "offer" | "puzzle";
export type FxArtAccent = "peach" | "lavender" | "green" | "blue" | "yellow";
export interface FxArt {
  art: FxArtKind;
  accent: FxArtAccent;
  category: string;
  title: string;
  wordmark?: [string, string];
}

/** Original line drawings represent activity categories, never third-party game assets. */
export function OpportunityArt({
  opportunity,
  large = false,
}: {
  opportunity: FxArt;
  large?: boolean;
}) {
  const survey = opportunity.category === "surveys";
  return (
    <div
      className={`opportunity-art category-${opportunity.category} ${large ? "art-large" : ""}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        width="44"
        height="44"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {survey ? (
          <>
            <path d="M17 10H43L49 16V52H17V10Z" />
            <path d="M43 10V17H49M25 25H40M25 32H38M25 39H33" />
            <circle cx="44" cy="44" r="11" fill="var(--sage)" />
            <path d="M39 44L43 48L49 41" />
          </>
        ) : (
          <>
            <path d="M18 22C13 23 10 34 8 44C7 51 12 54 17 49L24 42H40L47 49C52 54 57 51 56 44C54 34 51 23 46 22C39 20 25 20 18 22Z" />
            <path d="M17 31V39M13 35H21" />
            <circle cx="43" cy="32" r="1.6" />
            <circle cx="48" cy="37" r="1.6" />
            <path d="M29 22V15C29 11 33 10 36 11" />
          </>
        )}
      </svg>
    </div>
  );
}
