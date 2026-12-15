import type { GameSnapshot } from '@/shared/domain/types';
import { RPC, readCode, readSession, rpc, errorText, writeCode, writeSession } from '@/shared/api/supabase';
import type { GameRepository } from '../repository';

/** РЕАЛЬНАЯ реализация репозитория: Supabase (PostgREST RPC).
 *  Клиент не считает монеты/энергию/награды, а только просит снимок и выполняет действия.
 *  Каждая ошибка приходит с сервера текстом на русском. */

export class SessionMissingError extends Error {
  constructor() {
    super('SESSION_MISSING');
    this.name = 'SessionMissingError';
  }
}

function requireToken(): string {
  const session = readSession();
  if (!session) throw new SessionMissingError();
  return session.token;
}

export interface SupabaseRepository extends GameRepository {
  /** Код, по которому игрок вошёл: сервер его не знает, он только у устройства. */
  accessCode(): string | null;
  signOut(): Promise<void>;
}

export function createSupabaseRepository(): SupabaseRepository {
  return {
    accessCode: readCode,

    async loadSnapshot() {
      const token = requireToken();
      const snapshot = await rpc<GameSnapshot & { serverTime: number }>(RPC.snapshot, { p_token: token });
      return snapshot;
    },

    async claimDailyBonus() {
      const token = requireToken();
      const result = await rpc<{ reward: number }>(RPC.claimDaily, { p_token: token });
      const snapshot = await rpc<GameSnapshot>(RPC.snapshot, { p_token: token });
      return { snapshot, reward: result.reward };
    },

    async signOut() {
      const token = readSession()?.token;
      writeSession(null);
      writeCode(null);
      if (!token) return;
      try {
        await rpc<void>(RPC.signOut, { p_token: token });
      } catch {
        // Сессия уже отозвана на сервере — локальная очистка уже сделана.
      }
    },
  };
}

/** Первый запуск: сервер выдаёт код, показывает его один раз. */
export async function createPlayer(): Promise<{ code: string; publicId: string }> {
  const result = await rpc<{ code: string; token: string; expiresAt: string; publicId: string }>(
    RPC.playerCreate,
    { p_ip: null, p_user_agent: navigator.userAgent },
  );
  writeCode(result.code);
  writeSession({ token: result.token, publicId: result.publicId, expiresAt: result.expiresAt });
  return { code: result.code, publicId: result.publicId };
}

/** Вход по коду: единственный ключ, который игрок может сохранить. */
export async function signInWithCode(code: string): Promise<{ publicId: string }> {
  const normalized = code.trim().toUpperCase();
  const result = await rpc<{ token: string; expiresAt: string; publicId: string }>(
    RPC.sessionCreate,
    { p_code: normalized, p_ip: null, p_user_agent: navigator.userAgent },
  );
  writeCode(normalized);
  writeSession({ token: result.token, publicId: result.publicId, expiresAt: result.expiresAt });
  return { publicId: result.publicId };
}

export { errorText };
