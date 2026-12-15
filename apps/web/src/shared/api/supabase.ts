/** Клиент Supabase без внешней библиотеки: только fetch к REST и RPC.
 *  В браузер попадают исключительно публичные значения (URL + anon key).
 *  service_role в клиентском коде не используется никогда. */

import { env } from '@/shared/config/env';

const SESSION_KEY = 'jc.supabase.session';
const CODE_KEY = 'jc.supabase.code';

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
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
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
  const data: unknown = text ? JSON.parse(text) : null;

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
