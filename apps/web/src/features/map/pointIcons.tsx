import type { ReactNode } from 'react';
import type { GameEngineId } from '@/games/registry';

const s = { stroke: '#1b1620', strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** Временные иконки игр (векторные, в стиле проекта). */
export const POINT_ICONS: Record<GameEngineId, ReactNode> = {
  match3: (
    <>
      <circle cx="12" cy="25" r="9" fill="#d1323f" {...s} /><circle cx="24" cy="25" r="9" fill="#f5b83d" {...s} /><circle cx="36" cy="25" r="9" fill="#3e9b5f" {...s} />
      <path d="M16 22l3-3" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".8" />
    </>
  ),
  memory: (
    <>
      <rect x="6" y="10" width="20" height="28" rx="4" fill="#5fa8e8" transform="rotate(-10 16 24)" {...s} />
      <rect x="22" y="10" width="20" height="28" rx="4" fill="#f4f7f2" transform="rotate(10 32 24)" {...s} />
      <polygon points="32,17 34,23 40,23 35,27 37,33 32,29 27,33 29,27 24,23 30,23" fill="#d1323f" stroke="#8e1f29" strokeWidth="1.5" strokeLinejoin="round" transform="rotate(10 32 24)" />
    </>
  ),
  catch: (
    <>
      <rect x="12" y="20" width="24" height="20" rx="3" fill="#d1323f" {...s} /><rect x="22" y="20" width="4" height="20" fill="#f5b83d" /><rect x="10" y="14" width="28" height="9" rx="3" fill="#b3303b" {...s} />
      <path d="M24 14Q14 2 10 10Q14 16 24 14zM24 14Q34 2 38 10Q34 16 24 14z" fill="#f5b83d" {...s} />
    </>
  ),
  hidden: (
    <>
      <circle cx="20" cy="20" r="12" fill="#bfe4f5" {...s} /><path d="M29 29l12 12" stroke="#1b1620" strokeWidth="7" strokeLinecap="round" /><path d="M29 29l12 12" stroke="#8a5a14" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M14 16Q17 11 22 12" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  kitchen: (
    <>
      <circle cx="15" cy="16" r="8" fill="#f4f7f2" {...s} /><circle cx="33" cy="16" r="8" fill="#f4f7f2" {...s} /><circle cx="24" cy="12" r="9" fill="#f4f7f2" {...s} />
      <rect x="13" y="20" width="22" height="18" rx="3" fill="#f4f7f2" {...s} /><rect x="14.5" y="30" width="19" height="5" fill="#d1323f" />
    </>
  ),
};
