/** Drawings for the descent, from orbit to the ground. All of them are decoration. */

// Kept clear of the headline, which sits at the top left.
const stars = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 397) % 1280,
  y: (i * 211) % 560,
  r: 0.7 + (i % 4) * 0.45,
  opacity: 0.45 + (i % 5) * 0.12,
})).filter(({ x, y }) => x > 700 || y < 100)

export function Orbit({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1280 860"
      preserveAspectRatio="xMidYMax slice"
      className={className}
    >
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5f9ad0" />
          <stop offset="1" stopColor="#1f4c8f" />
        </linearGradient>
        <clipPath id="globe">
          <circle cx="640" cy="1690" r="1090" />
        </clipPath>
      </defs>
      <g fill="#fff">
        {stars.map((star) => (
          <circle
            key={`${star.x}-${star.y}`}
            cx={star.x}
            cy={star.y}
            r={star.r}
            opacity={star.opacity}
          />
        ))}
      </g>
      <circle cx="640" cy="1690" r="1134" fill="#2b4f9a" opacity=".35" />
      <circle cx="640" cy="1690" r="1110" fill="#7fb4e6" opacity=".45" />
      <circle cx="640" cy="1690" r="1090" fill="url(#sea)" />
      <g clipPath="url(#globe)">
        <path
          d="M60 900C70 800 150 742 238 716C300 690 352 702 380 676C420 646 486 660 470 690C452 716 400 716 408 746C416 780 350 790 330 830C316 860 260 850 240 900Z"
          fill="#6f8b4a"
        />
        <path
          d="M150 900C170 830 236 800 300 780C330 780 316 820 290 840L240 900Z"
          fill="#55703a"
        />
        <path
          d="M690 650C740 618 812 626 868 644C930 640 1010 668 1090 716C1170 760 1250 820 1290 900L980 900C960 850 900 836 880 800C850 770 800 790 780 750C750 730 700 690 690 650Z"
          fill="#6f8b4a"
        />
        <path
          d="M880 700C950 690 1040 730 1100 790C1130 830 1140 870 1130 900L1010 900C990 840 930 820 910 780C890 750 860 720 880 700Z"
          fill="#c9a86a"
        />
        <path
          d="M-20 780C300 600 420 610 610 612M700 700C860 690 1000 740 1220 860"
          fill="none"
          stroke="#fff"
          strokeWidth="16"
          strokeLinecap="round"
          opacity=".5"
        />
      </g>
    </svg>
  )
}

/** The hourglass from the app icon, at 96 by 126 from its own origin. */
function Capsule() {
  return (
    <>
      <rect width="96" height="126" rx="24" fill="#f4ead6" />
      <path d="M72 0a24 24 0 0 1 24 24v78a24 24 0 0 1-24 24z" fill="#d5c6a4" />
      <path
        d="M22 16H74C76 40 54 50 52 63C54 76 76 86 74 110H22C20 86 42 76 44 63C42 50 20 40 22 16Z"
        fill="#8d7a55"
      />
      <path
        d="M28 36C38 30 58 42 68 34C64 48 52 52 48 64C44 52 32 48 28 36Z"
        fill="#e0ad63"
      />
      <path d="M23 110C24 90 36 84 48 78C60 84 72 90 73 110Z" fill="#55703a" />
    </>
  )
}

export function Lander({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 260 400" className={className}>
      <path
        d="M10 130C10 40 80 6 130 6S250 40 250 130C228 112 204 112 188 130C168 110 148 110 130 130C112 110 92 110 72 130C56 112 32 112 10 130Z"
        fill="#f4ead6"
      />
      <path
        d="M130 6C96 30 74 76 72 130C92 110 112 110 130 130Z"
        fill="#6f8b4a"
      />
      <path
        d="M130 6C166 30 186 76 188 130C204 112 228 112 250 130C250 40 180 6 130 6Z"
        fill="#a98d5c"
      />
      <path
        d="M10 130L104 262M72 130L118 262M130 130V262M188 130L142 262M250 130L156 262"
        stroke="#f4ead6"
        strokeWidth="2"
        fill="none"
      />
      <g transform="translate(82 260)">
        <Capsule />
      </g>
    </svg>
  )
}

export function Clouds({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1280 700"
      preserveAspectRatio="xMidYMid slice"
      className={className}
    >
      <g fill="#fff">
        <path
          d="M-60 640c0-54 60-74 100-50 20-56 110-66 140-12 50-30 118 0 112 62z"
          opacity=".75"
        />
        <path
          d="M880 150c0-40 44-54 74-36 14-42 82-48 104-8 36-22 88 0 84 44z"
          opacity=".5"
        />
        <path
          d="M960 690c0-60 70-84 114-56 24-64 126-74 160-14 56-34 134 0 128 70z"
          opacity=".9"
        />
      </g>
    </svg>
  )
}

/** The venue at dusk, with the lander down beside it. */
export function Ground({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1280 620"
      preserveAspectRatio="xMidYMax slice"
      className={className}
    >
      <circle cx="930" cy="330" r="96" fill="#ffd98a" />
      <path
        d="M0 390C160 320 300 350 460 390C640 330 800 340 980 400C1100 370 1200 380 1280 400V620H0Z"
        fill="#9c5a3c"
      />
      <path
        d="M0 470C200 400 420 420 640 470C880 410 1100 430 1280 480V620H0Z"
        fill="#6b6a35"
      />
      <path d="M470 474V340L640 260L810 340V474Z" fill="#f4ead6" />
      <path d="M640 260L810 340V474H740V307Z" fill="#cdb68a" />
      <path
        d="M446 350L640 250L834 350L822 368L640 276L458 368Z"
        fill="#4a2c1c"
      />
      <rect x="540" y="352" width="200" height="92" rx="6" fill="#0b0c08" />
      <text
        x="640"
        y="418"
        textAnchor="middle"
        fontSize="58"
        fontWeight="700"
        fill="#fff"
        style={{ fontFamily: "inherit" }}
      >
        00:00
      </text>
      <path
        d="M0 540C260 440 460 470 700 500C940 520 1100 480 1280 520V620H0Z"
        fill="#46562a"
      />
      <g fill="#2f3d1c">
        <path d="M70 552c-46-20-40-96 6-116 44 22 50 96 6 116v30h-12zM1080 530c-52-22-46-110 8-132 52 24 56 110 6 132v36h-14zM1190 540c-34-16-30-74 6-90 34 18 38 74 4 90v26h-10z" />
      </g>
      <ellipse cx="300" cy="556" rx="170" ry="12" fill="#2f3d1c" opacity=".6" />
      <path
        d="M150 556C156 520 196 520 214 532C236 502 286 508 300 528C326 516 356 530 362 556Z"
        fill="#f4ead6"
      />
      <path
        d="M214 532C236 502 286 508 300 528C284 534 274 544 272 556H196C198 546 204 538 214 532Z"
        fill="#6f8b4a"
      />
      <path
        d="M300 528C326 516 356 530 362 556H318C318 544 310 534 300 528Z"
        fill="#a98d5c"
      />
      <path
        d="M340 540L392 500M356 552L394 512"
        stroke="#f4ead6"
        strokeWidth="2"
      />
      <g transform="translate(388 468) rotate(5) scale(.68)">
        <Capsule />
      </g>
    </svg>
  )
}
