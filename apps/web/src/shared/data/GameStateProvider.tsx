import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { GameSnapshot } from '@/shared/domain/types';
import { createRepository } from './createRepository';
import {
  CODE_MASK,
  SessionMissingError,
  createPlayer,
  normalizeCode,
  signInWithCode,
} from './supabase/supabaseRepository';
import { readSession, errorText } from '@/shared/api/supabase';
import type { DemoControls } from './repository';

interface Ctx {
  snapshot: GameSnapshot;
  /** Украшения, только что полученные (для анимации появления) */
  freshDecorationIds: readonly string[];
  claimDaily: () => Promise<number | null>;
  demo?: DemoControls & { apply: (fn: () => Promise<GameSnapshot>) => Promise<void> };
  /** Серверный режим: код доступа и выход из сессии */
  server?: {
    accessCode: string | null;
    signOut: () => Promise<void>;
  };
  /** Перезагрузить снимок с сервера (после заказа или награды) */
  refresh: () => Promise<void>;
}

const GameStateContext = createContext<Ctx | null>(null);

export function useGameState(): Ctx {
  const ctx = useContext(GameStateContext);
  if (!ctx) throw new Error('useGameState вне GameStateProvider');
  return ctx;
}

type Status = 'loading' | 'ready' | 'error' | 'no-session';

export function GameStateProvider({ children }: { children: ReactNode }) {
  const bundle = useMemo(() => createRepository(), []);
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string>('');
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
    setError('');
    bundle.repo.loadSnapshot().then(
      (s) => {
        accept(s);
        setStatus('ready');
      },
      (e: unknown) => {
        if (e instanceof SessionMissingError) {
          setStatus('no-session');
          return;
        }
        setError(errorText(e));
        setStatus('error');
      },
    );
  }, [bundle, accept]);

  useEffect(() => {
    if (bundle.server && !readSession()) {
      setStatus('no-session');
      return;
    }
    load();
  }, [load, bundle]);

  const claimDaily = useCallback(async () => {
    try {
      const { snapshot: s, reward } = await bundle.repo.claimDailyBonus();
      accept(s);
      return reward;
    } catch {
      return null;
    }
  }, [bundle, accept]);

  const refresh = useCallback(async () => {
    try {
      accept(await bundle.repo.loadSnapshot());
    } catch (e) {
      setError(errorText(e));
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

  const server = useMemo(() => {
    const s = bundle.server;
    if (!s) return undefined;
    return {
      accessCode: s.accessCode(),
      signOut: async () => {
        await s.signOut();
        setSnapshot(null);
        setStatus('no-session');
      },
    };
  }, [bundle]);

  if (status === 'no-session') {
    return (
      <EntryScreen
        onEnter={() => {
          setStatus('loading');
          load();
        }}
      />
    );
  }

  if (status === 'error') {
    return (
      <div className="boot">
        <p>Не удалось загрузить данные.</p>
        {error ? <p className="boot__hint">{error}</p> : null}
        <button className="btn btn--primary" onClick={load}>Повторить</button>
      </div>
    );
  }
  if (!snapshot) return <div className="boot">Загрузка…</div>;

  return (
    <GameStateContext.Provider
      value={{ snapshot, freshDecorationIds: fresh, claimDaily, demo, server, refresh }}
    >
      {children}
    </GameStateContext.Provider>
  );
}

/** Вход по коду: первый запуск получает код от сервера, вернувшийся игрок вводит свой. */
function EntryScreen({ onEnter }: { onEnter: () => void }) {
  const [mode, setMode] = useState<'start' | 'enter'>('start');
  const [code, setCode] = useState('');
  const [issued, setIssued] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await createPlayer();
      setIssued(result.code);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await signInWithCode(code);
      onEnter();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="boot entry">
      <h1 className="entry__title">Jungle Chef: Christmas Rescue</h1>

      {issued ? (
        <div className="entry__card">
          <p>Ваш код доступа. Сохраните его — по нему вы вернётесь к своему прогрессу.</p>
          <p className="entry__code">{issued}</p>
          <button className="btn btn--primary" onClick={onEnter}>Начать</button>
        </div>
      ) : mode === 'start' ? (
        <div className="entry__card">
          <p>Новый игрок получает код доступа. Он один на всё событие.</p>
          <button className="btn btn--primary" onClick={start} disabled={busy}>
            {busy ? 'Создаём…' : 'Получить код'}
          </button>
          <button className="btn" onClick={() => setMode('enter')}>У меня есть код</button>
        </div>
      ) : (
        <div className="entry__card">
          <label className="entry__label" htmlFor="access-code">Код доступа</label>
          <input
            id="access-code"
            className="entry__input"
            value={code}
            onChange={(e) => setCode(normalizeCode(e.target.value))}
            placeholder={CODE_MASK}
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            maxLength={9}
          />
          <button className="btn btn--primary" onClick={submit} disabled={busy || code.length < 9}>
            {busy ? 'Входим…' : 'Войти'}
          </button>
          <button className="btn" onClick={() => setMode('start')}>Я новый игрок</button>
        </div>
      )}

      {error ? <p className="entry__error">{error}</p> : null}
    </div>
  );
}
