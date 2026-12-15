const svg = (size: number) => ({ width: size, height: size, viewBox: '0 0 32 32', fill: 'none' } as const);

/** Монета: золотой кружок с бананом вместо профиля. */
export function CoinIcon({ size = 28 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="#f5b83d" />
      <circle cx="16" cy="16" r="9" fill="#ffe58a" />
      <path d="M11 20c0-5 3-8 8-9-2 2-3 3-3 5s1 3 3 3c-3 2-6 2-8 1z" fill="#a55f10" />
      <path d="M10 12c1.5-3 4-5 7-5" stroke="#a55f10" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Энергия — банан. */
export function BananaIcon({ size = 26 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <path d="M6 8c1 12 8 19 19 19 3 0 5-2 5-5-6 2-15-2-19-14z" fill="#f5b83d" stroke="#a55f10" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 7c-1-2 0-3 2-3" stroke="#a55f10" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Ежедневный подарок. */
export function GiftIcon({ size = 28 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <rect x="6" y="14" width="20" height="12" rx="2" fill="#d1323f" />
      <rect x="5" y="10" width="22" height="6" rx="2" fill="#a52330" />
      <rect x="14.5" y="10" width="3" height="16" fill="#ffe58a" />
      <path d="M16 10C13 10 10 8 11 6s4 0 5 4M16 10c3 0 6-2 5-4s-4 0-5 4" fill="#ffe58a" stroke="#a52330" strokeWidth="1.2" />
    </svg>
  );
}

/** Комната — домик. */
export function HomeIcon({ size = 26 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <path d="M5 15l11-9 11 9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 14v12h16V14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 26v-7h6v7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Карта — сложенный лист с точкой. */
export function MapIcon({ size = 26 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3z" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 5v19M20 8v19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Профиль — горилла в рамке. */
export function UserIcon({ size = 26 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <circle cx="16" cy="12" r="5.5" stroke="currentColor" strokeWidth="2.4" />
      <path d="M6 27c0-5.5 4.5-9 10-9s10 3.5 10 9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ size = 22 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <path d="M7 17l6 6 12-14" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LockIcon({ size = 22 }: { size?: number }) {
  return (
    <svg {...svg(size)} aria-hidden="true">
      <rect x="8" y="14" width="16" height="12" rx="3" stroke="currentColor" strokeWidth="2.4" />
      <path d="M12 14v-3a4 4 0 018 0v3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
