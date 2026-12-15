import type { GameEngineId } from '@/games/registry';

/** Доменные типы: контракт между клиентом и будущим сервером.
 *  Клиент только отображает эти данные и не вычисляет по ним монеты, энергию или награды. */

export type PointStatus = 'locked' | 'available' | 'completed' | 'active';

export interface MapPointState {
  engine: GameEngineId;
  status: PointStatus;
  levelsDone: number;
  levelsTotal: number;
  energyCost: number;
  /** Причина блокировки (текст приходит с сервера) */
  lockedReason?: string;
}

/** Положение украшения в комнате, доли размеров сцены (0–1). */
export interface DecorationSlot {
  x: number;
  y: number;
  /** Ширина в долях ширины сцены */
  w: number;
  /** Отношение ширины к высоте ассета */
  aspect: number;
  zIndex: number;
}

export interface DecorationDef {
  id: string;
  title: string;
  description: string;
  /** id ассета в manifest.ts */
  assetId: string;
  slot: DecorationSlot;
  /** Цвет-метка для коллекции в профиле */
  accent: string;
}

export interface EnergyState {
  current: number;
  max: number;
  /** Время появления следующей единицы (мс, серверное). null — запас полон. Только для отображения. */
  nextPointAt: number | null;
}

export interface DailyBonusState {
  rewards: readonly number[];
  /** День серии (1..N), выдаваемый сегодня или уже выданный сегодня */
  currentDay: number;
  claimedToday: boolean;
}

export type ShopCategoryId = 'food' | 'drinks' | 'combo' | 'merch' | 'special';

export interface ShopCategory {
  id: ShopCategoryId;
  title: string;
}

export interface ShopItem {
  id: string;
  categoryId: ShopCategoryId;
  title: string;
  description: string;
  terms: string;
  priceCoins: number;
  stockLeft: number;
  assetId: string;
}

export type OrderStatus = 'new' | 'issued' | 'cancelled';

/** Заказ из магазина: пришёл с сервера в снимке, клиент его не создаёт сам. */
export interface Order {
  id: string;
  itemId: string;
  title: string;
  /** Код получения приза на кассе */
  claimCode: string;
  priceCoins: number;
  status: OrderStatus;
  /** Мс, серверное время */
  createdAt: number;
}

export interface PlayerStats {
  levelsCompleted: number;
  bestStreak: number;
  ordersCount: number;
}

export interface GameSnapshot {
  player: { publicId: string };
  coins: number;
  energy: EnergyState;
  daily: DailyBonusState;
  map: readonly MapPointState[];
  decorations: readonly DecorationDef[];
  ownedDecorationIds: readonly string[];
  shopCategories: readonly ShopCategory[];
  shopItems: readonly ShopItem[];
  orders: readonly Order[];
  stats: PlayerStats;
  /** Серверное время снимка: часы клиента для таймеров не используются. */
  serverTime: number;
}
