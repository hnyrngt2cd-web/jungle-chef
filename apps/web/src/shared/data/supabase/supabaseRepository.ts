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
      const data = await rpc<ServerSnapshot>(RPC.getSnapshot, { p_token: token });
      return toSnapshot(data);
    },

    async claimDailyBonus() {
      const token = requireToken();
      const result = await rpc<{ reward: number }>(RPC.claimDaily, { p_token: token });
      const snapshot = await this.loadSnapshot();
      return { snapshot, reward: Number(result?.reward ?? 0) };
    },

    async createOrder(itemId) {
      const token = requireToken();
      // Монеты, остаток склада и код получения считает create_order — на клиенте правил нет.
      const result = await rpc<{ claimCode?: string }>(RPC.createOrder, {
        p_token: token,
        p_item_code: itemId,
      });
      const snapshot = await this.loadSnapshot();
      return { snapshot, claimCode: String(result?.claimCode ?? '') };
    },

    async signOut() {
      const token = readSession()?.token;
      writeSession(null);
      writeCode(null);
      if (!token) return;
      try {
        await rpc<void>(RPC.sessionSignOut, { p_token: token });
      } catch {
        // Сессия уже отозвана на сервере — локальная очистка уже сделана.
      }
    },
  };
}

/** Формат кода: 8 символов, алфавит без похожих букв, вид XXXX-XXXX (generate_access_code). */
export const CODE_MASK = 'XXXX-XXXX';

/** Приводит ввод к виду XXXX-XXXX: без дефисов, верхний регистр, дефис после 4-го. */
export function normalizeCode(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
}

function saveSession(result: { token: string; expiresAt: string; publicId?: string }): string {
  const publicId = result.publicId ?? '';
  writeSession({ token: result.token, publicId, expiresAt: result.expiresAt });
  return publicId;
}

/** Первый запуск: сервер выдаёт код, показывает его один раз. */
export async function createPlayer(): Promise<{ code: string; publicId: string }> {
  const result = await rpc<{ code: string; token: string; expiresAt: string; publicId: string }>(
    RPC.playerCreate,
    { p_ip: null, p_user_agent: navigator.userAgent },
  );
  const code = normalizeCode(result.code);
  writeCode(code);
  saveSession(result);
  return { code, publicId: result.publicId };
}

/** Вход по коду: единственный ключ, который игрок может сохранить. */
export async function signInWithCode(code: string): Promise<{ publicId: string }> {
  const normalized = normalizeCode(code);
  const result = await rpc<{ token: string; expiresAt: string; publicId: string }>(
    RPC.sessionCreate,
    { p_code: normalized, p_ip: null, p_user_agent: navigator.userAgent },
  );
  writeCode(normalized);
  saveSession(result);
  return { publicId: result.publicId ?? '' };
}

/* ---------------------------------------------------------------------------
 * Приведение ответа get_snapshot() к доменному GameSnapshot.
 * Сервер отдаёт snake/camel-смесь в отдельных полях, поэтому разбор собран здесь,
 * а не в UI: экраны видят только типы из domain/types.ts.
 * ------------------------------------------------------------------------- */

interface ServerMapPoint {
  engine?: string;
  status?: string;
  levelsDone?: number;
  levelsTotal?: number;
  energyCost?: number;
  lockedReason?: string | null;
}

interface ServerSnapshot {
  player?: { publicId?: string };
  coins?: number | string;
  energy?: { current?: number; max?: number; nextPointAt?: number | string | null };
  daily?: { rewards?: readonly number[]; currentDay?: number; claimedToday?: boolean };
  map?: readonly ServerMapPoint[];
  decorations?: readonly {
    id: string;
    title: string;
    description?: string;
    assetId: string;
    slot: GameSnapshot['decorations'][number]['slot'];
    accent?: string;
  }[];
  ownedDecorationIds?: readonly string[];
  shopCategories?: readonly { id: string; title: string }[];
  shopItems?: readonly {
    id: string;
    categoryId: string;
    title: string;
    description?: string;
    terms?: string;
    priceCoins?: number;
    stockLeft?: number;
    assetId?: string;
  }[];
  orders?: readonly {
    id: string;
    itemId?: string | null;
    title?: string | null;
    claimCode?: string;
    priceCoins?: number | string;
    status?: string;
    createdAt?: string;
  }[];
  stats?: { levelsCompleted?: number; bestStreak?: number; ordersCount?: number };
  serverTime?: number | string;
}

type OrderStatus = GameSnapshot['orders'][number]['status'];
const ORDER_STATUSES: readonly OrderStatus[] = ['new', 'issued', 'cancelled'];

function toOrderStatus(value: string | undefined): OrderStatus {
  return ORDER_STATUSES.includes(value as OrderStatus) ? (value as OrderStatus) : 'new';
}

type PointStatus = GameSnapshot['map'][number]['status'];
const STATUSES: readonly PointStatus[] = ['locked', 'available', 'completed', 'active'];

function toStatus(value: string | undefined): PointStatus {
  return STATUSES.includes(value as PointStatus) ? (value as PointStatus) : 'locked';
}

function toSnapshot(data: ServerSnapshot): GameSnapshot {
  const energy = data?.energy ?? {};
  const daily = data?.daily ?? {};
  const stats = data?.stats ?? {};

  return {
    player: { publicId: data?.player?.publicId ?? '' },
    coins: Number(data?.coins ?? 0),
    energy: {
      current: Number(energy.current ?? 0),
      max: Number(energy.max ?? 0),
      nextPointAt: energy.nextPointAt == null ? null : Number(energy.nextPointAt),
    },
    daily: {
      rewards: daily.rewards ?? [],
      currentDay: Number(daily.currentDay ?? 1),
      claimedToday: Boolean(daily.claimedToday),
    },
    map: (data?.map ?? []).map((p) => ({
      engine: (p.engine ?? 'match3') as GameSnapshot['map'][number]['engine'],
      status: toStatus(p.status),
      levelsDone: Number(p.levelsDone ?? 0),
      levelsTotal: Number(p.levelsTotal ?? 0),
      energyCost: Number(p.energyCost ?? 0),
      ...(p.lockedReason ? { lockedReason: p.lockedReason } : {}),
    })),
    decorations: (data?.decorations ?? []).map((d) => ({
      id: d.id,
      title: d.title,
      description: d.description ?? '',
      assetId: d.assetId,
      slot: d.slot,
      accent: d.accent ?? '#4fb374',
    })),
    ownedDecorationIds: data?.ownedDecorationIds ?? [],
    shopCategories: (data?.shopCategories ?? []) as unknown as GameSnapshot['shopCategories'],
    shopItems: (data?.shopItems ?? []).map((i) => ({
      id: i.id,
      categoryId: i.categoryId as GameSnapshot['shopItems'][number]['categoryId'],
      title: i.title,
      description: i.description ?? '',
      terms: i.terms ?? '',
      priceCoins: Number(i.priceCoins ?? 0),
      stockLeft: Number(i.stockLeft ?? 0),
      assetId: i.assetId ?? 'shop.gift',
    })),
    orders: (data?.orders ?? []).map((o) => ({
      id: o.id,
      itemId: o.itemId ?? '',
      title: o.title ?? '',
      claimCode: o.claimCode ?? '',
      priceCoins: Number(o.priceCoins ?? 0),
      status: toOrderStatus(o.status),
      createdAt: o.createdAt ? new Date(o.createdAt).getTime() : 0,
    })),
    stats: {
      levelsCompleted: Number(stats.levelsCompleted ?? 0),
      bestStreak: Number(stats.bestStreak ?? 0),
      ordersCount: Number(stats.ordersCount ?? 0),
    },
    // Иначе таймер энергии считался бы по часам устройства, а они врут на минуты.
    serverTime: Number(data?.serverTime ?? Date.now()),
  };
}

export { errorText };
