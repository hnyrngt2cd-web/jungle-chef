/** Клиент Supabase без внешней библиотеки: только fetch к REST и RPC.
 *  В браузер попадают исключительно публичные значения (URL + anon key).
 *  service_role в клиентском коде не используется никогда. */

import { env } from '@/shared/config/env';

const SESSION_KEY = 'jc.supabase.session';
const CODE_KEY = 'jc.supabase.code';

/** Имена серверных функций. Должны совпадать с db/migrations/0004_rpc_client.sql. */
export const RPC = {
  playerCreate: 'player_create',
  sessionCreate: 'session_create',
  sessionSignOut: 'session_sign_out',
  getSnapshot: 'get_snapshot',
  claimDaily: 'claim_daily',
  createOrder: 'create_order',
  nextLevel: 'next_level',
  startLevel: 'start_level',
  completeLevel: 'complete_level',
} as const;

export type RpcName = (typeof RPC)[keyof typeof RPC];

export interface StoredSession {
  token: string;
  publicId: string;
  expiresAt: string;
}

export class SupabaseError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'SupabaseError';
  }
}

function headers(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    apikey: env.supabaseAnonKey,
    Authorization: `Bearer ${env.supabaseAnonKey}`,
  };
}

/** RPC-вызов (PostgREST /rest/v1/rpc/<fn>). Ошибки БД приходят как { message, code }. */
export async function rpc<T>(fn: RpcName, args: Record<string, unknown> = {}): Promise<T> {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new SupabaseError('Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY');
  }

  let res: Response;
  try {
    res = await fetch(`${env.supabaseUrl}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(args),
    });
  } catch {
    throw new SupabaseError('Нет связи с сервером. Проверьте интернет и повторите.');
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const err = data as { message?: string; code?: string; hint?: string } | null;
    throw new SupabaseError(err?.message ?? `Ошибка ${res.status}`, err?.code);
  }
  return data as T;
}

export function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.token || new Date(parsed.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeSession(session: StoredSession | null): void {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/** Код игрока: единственный ключ входа. Хранится только на устройстве. */
export function readCode(): string | null {
  return localStorage.getItem(CODE_KEY);
}

export function writeCode(code: string | null): void {
  if (!code) localStorage.removeItem(CODE_KEY);
  else localStorage.setItem(CODE_KEY, code);
}

/** Последняя ошибка уходит в GameStateProvider как текст, а не как объект. */
export function errorText(e: unknown): string {
  if (e instanceof SupabaseError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Неизвестная ошибка';
}

/* --- Экономика уровня: типы и вызовы серверных функций (0005_level_economy.sql).
 *  Награды определяет только сервер: клиент присылает сводку, ничего не считает. */

export interface LevelParams {
  levelId: string;
  number: number;
  title: string;
  targetScore: number;
  moveLimit: number | null;
  timeLimitSec: number | null;
  energyCost: number;
}

export interface StartLevelResult {
  levelRunId: string;
  seed: number;
  levelId: string;
  energyCurrent: number;
  energyMax: number;
  nextPointAt: number | null;
}

export interface CompleteLevelResult {
  completed: boolean;
  coinsEarned: number;
  decorationGranted: string | null;
  pointCompleted: boolean;
  pointUnlocked: string | null;
  levelRunId: string;
}

/** Параметры следующего непройденного уровня точки (сервер ведёт цепочку сам). */
export function nextLevel(token: string, pointCode: string): Promise<LevelParams> {
  return rpc<LevelParams>(RPC.nextLevel, { p_token: token, p_point_code: pointCode });
}

/** Запуск уровня: сервер списывает энергию и выдаёт seed для game-core. */
export function startLevel(token: string, levelId: string): Promise<StartLevelResult> {
  return rpc<StartLevelResult>(RPC.startLevel, { p_token: token, p_level_id: levelId });
}

/** Завершение уровня: сводка от клиента, награду начисляет сервер. */
export function completeLevel(
  token: string,
  levelRunId: string,
  score: number,
  actions: unknown[],
  completed: boolean,
): Promise<CompleteLevelResult> {
  return rpc<CompleteLevelResult>(RPC.completeLevel, {
    p_token: token,
    p_level_run_id: levelRunId,
    p_score: score,
    p_actions: actions,
    p_completed: completed,
  });
}
