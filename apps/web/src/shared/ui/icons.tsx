import type { ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const HomeIcon = () => (
  <Icon>
    <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  </Icon>
);
export const MapIcon = () => (
  <Icon>
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" />
  </Icon>
);
export const GiftIcon = () => (
  <Icon>
    <path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3-2-5 1" />
  </Icon>
);
export const UserIcon = () => (
  <Icon>
    <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6" />
  </Icon>
);

const raw = { viewBox: '0 0 24 24', 'aria-hidden': true } as const;

/** Монета Jungle Chef (временный вариант) */
export const CoinIcon = ({ size = 24 }: { size?: number }) => (
  <svg {...raw} width={size} height={size}>
    <circle cx="12" cy="12" r="10" fill="#f5b83d" stroke="#b8791a" strokeWidth="2" />
    <circle cx="12" cy="12" r="6.8" fill="none" stroke="#c98a1c" strokeWidth="1.4" />
    <polygon
      points="12,7 13.29,10.22 16.76,10.45 14.09,12.68 14.94,16.05 12,14.2 9.06,16.05 9.91,12.68 7.24,10.45 10.71,10.22"
      fill="#fff3c4" stroke="#b8791a" strokeWidth="0.8" strokeLinejoin="round"
    />
  </svg>
);

/** Банан — единица энергии (джунгли) */
export const BananaIcon = ({ size = 24, muted = false }: { size?: number; muted?: boolean }) => (
  <svg {...raw} width={size} height={size} opacity={muted ? 0.35 : 1}>
    <path
      d="M6 3Q3 14 12 20Q17 23 21 19Q15 19 11 16Q7 12 6 3Z"
      fill="#f7d046" stroke="#8a5a14" strokeWidth="1.8" strokeLinejoin="round"
    />
    <path d="M6 3L8 1.5" stroke="#6b4a1a" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const LockIcon = () => (
  <svg {...raw} width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor" fillOpacity=".2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export const CheckIcon = () => (
  <svg {...raw} width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
);

export const CloseIcon = () => (
  <svg {...raw} width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
