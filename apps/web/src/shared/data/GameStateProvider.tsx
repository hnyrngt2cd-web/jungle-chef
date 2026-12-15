import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameSnapshot } from '@/shared/domain/types';
import { createRepository } from './createRepository';
import type { DemoControls } from './repository';

interface Ctx {
  snapshot: GameSnapshot;
  /** Украшения, только что полученные (для анимации появления) */
  freshDecorationIds: readonly string[];
  claimDaily: () => Promise<number | null>;
  demo?: DemoControls & { apply: (fn: () => Promise<GameSnapshot>) => Promise<void> };
}

const GameStateContext = createContext<Ctx | null>(null);

export function useGameState(): Ctx {
  const ctx = useContext(GameStateContext);
  if (!ctx) throw new Error('useGameState вне GameStateProvider');
  return ctx;
}

type Status = 'loading' | 'ready' | 'error';

export function GameStateProvider({ children }: { children: ReactNode }) {
  const bundle = useMemo(() => createRepository(), []);
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [fresh, setFresh] = useState<readonly string[]>([]);
  const prevOwned = useRef<readonly string[] | null>(null);
  const freshTimer = useRef<number>();

  const accept = useCallback((next: GameSnapshot) => {
    const prev = prevOwned.current;
    if (prev) {
      const added = next.ownedDecorationIds.filter((id) => !prev.includes(id));
      if (added.length) {
        setFresh(added);
        window.clearTimeout(freshTimer.current);
        freshTimer.current = window.setTimeout(() => setFresh([]), 1400);
      }
    }
    prevOwned.current = next.ownedDecorationIds;
    setSnapshot(next);
  }, []);

  const load = useCallback(() => {
    setStatus('loading');
    bundle.repo.loadSnapshot().then(
      (s) => { accept(s); setStatus('ready'); },
      () => setStatus('error'),
    );
  }, [bundle, accept]);

  useEffect(() => { load(); }, [load]);

  const claimDaily = useCallback(async () => {
    try {
      const { snapshot: s, reward } = await bundle.repo.claimDailyBonus();
      accept(s);
      return reward;
    } catch {
      return null;
    }
  }, [bundle, accept]);

  const demo = useMemo(() => {
    const d = bundle.demo;
    if (!d) return undefined;
    return {
      ...d,
      apply: async (fn: () => Promise<GameSnapshot>) => accept(await fn()),
    };
  }, [bundle, accept]);

  if (status === 'error') {
    return (
      <div className="boot">
        <p>Не удалось загрузить данные.</p>
        <button className="btn btn--primary" onClick={load}>Повторить</button>
      </div>
    );
  }
  if (!snapshot) return <div className="boot">Загрузка…</div>;

  return (
    <GameStateContext.Provider value={{ snapshot, freshDecorationIds: fresh, claimDaily, demo }}>
      {children}
    </GameStateContext.Provider>
  );
}
