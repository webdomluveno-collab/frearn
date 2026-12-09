/** Original Freearn ribbon-and-parcel illustration, rendered without image requests. */
export function Gift({
  className = "",
  small = false,
}: {
  className?: string;
  small?: boolean;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 330"
      fill="none"
      aria-hidden="true"
    >
      <ellipse
        cx="181"
        cy="292"
        rx="115"
        ry="15"
        fill="currentColor"
        opacity=".1"
      />
      <g className="wr-gift-float">
        <path d="m63 140 116-38 119 39-117 43z" fill="#d5c9ff" />
        <path d="m63 140 118 42v103L63 242z" fill="#9377e0" />
        <path d="m181 182 117-41v102l-117 42z" fill="#bda7fa" />
        <path d="m112 158 24 9v102l-24-9z" fill="#ffbb98" />
        <path d="m226 166 24-9v104l-24 9z" fill="#ffd2b8" />
        <g className="wr-gift-lid">
          <path d="m55 124 124-41 127 42-125 44z" fill="#e6deff" />
          <path d="m55 124 126 45v28L55 151z" fill="#ad94eb" />
          <path d="m181 169 125-44v28l-125 44z" fill="#cbb8ff" />
          <path d="m103 107 26-9 128 44-27 10z" fill="#ffc6a5" />
          <path d="m103 141 26 9v28l-26-9z" fill="#ffbb98" />
          <path d="m227 152 29-10v28l-29 11z" fill="#ffd2b8" />
          <path
            d="M180 104c-81-1-83-70-40-57 24 7 36 42 40 57Zm0 0c75-6 79-75 38-60-23 8-35 45-38 60Z"
            stroke="#ffc6a5"
            strokeWidth="15"
            strokeLinejoin="round"
          />
          <path
            d="M179 103c-2-26 7-45 19-58"
            stroke="#ffe0cc"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
        {!small && (
          <>
            <path
              d="m278 56 6 16 17 6-17 6-6 17-6-17-16-6 16-6Z"
              fill="#c5eddf"
            />
            <path
              d="m49 198 4 11 12 4-12 5-4 12-4-12-11-5 11-4Z"
              fill="#ffbb98"
            />
            <circle cx="301" cy="202" r="4" fill="#c5eddf" />
            <circle cx="68" cy="64" r="4" fill="#bda7fa" />
          </>
        )}
      </g>
    </svg>
  );
}
