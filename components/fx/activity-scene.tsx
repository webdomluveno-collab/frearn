export type SceneKind = "surveys" | "games" | "offers" | "ads";
/** Original Freearn category drawings. Symbolic activities, never fabricated provider offers. */
export function ActivityScene({
  kind,
  className = "",
}: {
  kind: SceneKind;
  className?: string;
}) {
  return (
    <svg
      className={`activity-scene ${className}`}
      viewBox="0 0 400 300"
      fill="none"
      aria-hidden="true"
    >
      {kind === "surveys" ? (
        <>
          <ellipse cx="207" cy="265" rx="133" ry="13" fill="#153d3430" />
          <g transform="rotate(-10 200 150)">
            <rect
              x="123"
              y="39"
              width="162"
              height="212"
              rx="20"
              fill="#176b55"
            />
            <rect
              x="113"
              y="29"
              width="162"
              height="212"
              rx="20"
              fill="#fff9e8"
            />
            <rect x="139" y="58" width="72" height="10" rx="5" fill="#86cdb7" />
            <path
              d="M139 92H245M139 110H228M139 128H237"
              stroke="#9caa9f"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx="164" cy="184" r="24" fill="#b7ecd5" />
            <path
              d="M153 184L162 193L177 176"
              stroke="#176b55"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
          <path
            d="M39 87Q39 66 62 66H118Q138 66 138 87V116Q138 136 118 136H81L58 151V136Q39 136 39 116Z"
            fill="#5551f2"
          />
          <circle cx="68" cy="101" r="5" fill="white" />
          <circle cx="88" cy="101" r="5" fill="white" />
          <circle cx="108" cy="101" r="5" fill="white" />
          <path
            d="M298 150L307 169L328 172L311 187L314 208L295 198L277 208L281 187L265 172L287 169Z"
            fill="#ffb663"
          />
        </>
      ) : kind === "games" ? (
        <>
          <ellipse cx="202" cy="263" rx="145" ry="16" fill="#26205e30" />
          <path
            d="M109 65V230H291V65Q291 13 200 13Q109 13 109 65Z"
            fill="#aea0ed"
          />
          <path
            d="M133 77V230H267V77Q267 40 200 40Q133 40 133 77Z"
            fill="#6053b3"
          />
          <g transform="rotate(-12 200 170)">
            <path
              d="M98 122C77 134 54 218 67 237C80 256 99 235 127 214H271C299 235 318 256 331 237C344 218 321 134 300 122C258 102 140 102 98 122Z"
              fill="#e45f44"
            />
            <path
              d="M94 111C73 123 50 207 63 226C76 245 95 224 123 203H267C295 224 314 245 327 226C340 207 317 123 296 111C254 91 136 91 94 111Z"
              fill="#ff946d"
            />
            <path
              d="M119 137V174M100 155H138"
              stroke="#463c89"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <circle cx="266" cy="136" r="11" fill="#6654c7" />
            <circle cx="288" cy="159" r="11" fill="#6654c7" />
            <circle cx="244" cy="159" r="11" fill="#6654c7" />
            <circle cx="266" cy="181" r="11" fill="#6654c7" />
          </g>
          <path
            d="M69 37L74 57L95 62L74 68L68 88L62 68L42 62L62 56Z"
            fill="#fff1a7"
          />
        </>
      ) : kind === "offers" ? (
        <>
          <ellipse cx="200" cy="270" rx="130" ry="13" fill="#65531325" />
          <path
            d="M97 257V147Q97 44 200 44Q303 44 303 147V257H97Z"
            fill="#e1a95e"
          />
          <path
            d="M120 257V147Q120 69 200 69Q280 69 280 147V257H120Z"
            fill="#5551f2"
          />
          <path d="M135 257V223H177V189H219V155H261V257H135Z" fill="#cfc5ff" />
          <path d="M80 117L110 113L101 87L78 91Z" fill="#fff5cf" />
          <path
            d="M300 37L312 63L340 67L318 87L323 115L298 101L273 115L279 87L258 67L287 63Z"
            fill="#ff845f"
          />
          <path
            d="M183 137L214 107M185 107H214V136"
            stroke="#fff4c4"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <ellipse cx="206" cy="261" rx="130" ry="13" fill="#74372a25" />
          <g transform="rotate(7 200 155)">
            <rect
              x="77"
              y="87"
              width="250"
              height="156"
              rx="24"
              fill="#27345c"
            />
            <rect
              x="64"
              y="72"
              width="250"
              height="156"
              rx="24"
              fill="#5551f2"
            />
            <rect
              x="82"
              y="90"
              width="214"
              height="116"
              rx="12"
              fill="#d4ceff"
            />
            <path d="M171 115L171 182L222 149Z" fill="#5551f2" />
            <path d="M110 57L269 31L277 70L118 96Z" fill="#fff0c4" />
            <path
              d="M124 55L149 82M169 47L194 75M214 39L239 68"
              stroke="#ff8e69"
              strokeWidth="17"
            />
          </g>
          <circle cx="320" cy="53" r="22" fill="#ffca69" />
          <path
            d="M317 41V54L327 58"
            stroke="#784420"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
