import type { GameSnapshot } from '@/shared/domain/types';
import type { DemoControls, GameRepository } from '../repository';
import { DEMO_DECORATIONS, DEMO_SHOP_CATEGORIES, DEMO_SHOP_ITEMS } from './demoCatalog';

/** ДЕМО-РЕАЛИЗАЦИЯ репозитория. Хранит состояние в памяти страницы (при обновлении сбрасывается).
 *  Это НЕ игровая логика и не образец серверных правил: вся эта логика будет на сервере.
 *  Файл удаляется или заменяется при подключении API. */

const DAILY_REWARDS = [10, 15, 20, 25, 30, 40, 60] as const;

function initialState(): GameSnapshot {
  return {
    player: { publicId: 'JC-DEMO7K' },
    coins: 135,
    energy: { current: 3, max: 5, nextPointAt: Date.now() + 754_000 },
    daily: { rewards: DAILY_REWARDS, currentDay: 3, claimedToday: false },
    map: [
      { engine: 'match3', status: 'completed', levelsDone: 8, levelsTotal: 8, energyCost: 1 },
      { engine: 'memory', status: 'active', levelsDone: 3, levelsTotal: 8, energyCost: 1 },
      { engine: 'catch', status: 'available', levelsDone: 0, levelsTotal: 8, energyCost: 1 },
      { engine: 'hidden', status: 'locked', levelsDone: 0, levelsTotal: 8, energyCost: 1,
        lockedReason: 'Пройди 5 уровней в «Поймай подарки»' },
      { engine: 'kitchen', status: 'locked', levelsDone: 0, levelsTotal: 8, energyCost: 1,
        lockedReason: 'Пройди 5 уровней в «Поиск украшений»' },
    ],
    decorations: DEMO_DECORATIONS,
    ownedDecorationIds: [],
    shopCategories: DEMO_SHOP_CATEGORIES,
    shopItems: DEMO_SHOP_ITEMS,
    orders: [],
    stats: { levelsCompleted: 11, bestStreak: 3, ordersCount: 0 },
    serverTime: Date.now(),
  };
}

const latency = () => new Promise<void>((r) => setTimeout(r, 120));

export function createDemoRepository(): GameRepository & DemoControls {
  let state = initialState();
  const snap = (): GameSnapshot => structuredClone(state);

  return {
    async loadSnapshot() {
      await latency();
      return snap();
    },
    async claimDailyBonus() {
      await latency();
      if (state.daily.claimedToday) throw new Error('Бонус уже получен сегодня');
      const reward = state.daily.rewards[state.daily.currentDay - 1] ?? 0;
      state = { ...state, coins: state.coins + reward, daily: { ...state.daily, claimedToday: true } };
      return { snapshot: snap(), reward };
    },
    async createOrder(itemId) {
      await latency();
      // Демо: списание монет и остатка только для показа экранов. Настоящие правила — на сервере.
      const item = state.shopItems.find((i) => i.id === itemId);
      if (!item) throw new Error('Товар не найден');
      if (!item.stockLeft) throw new Error('Товар закончился');
      if (state.coins < item.priceCoins) throw new Error('Не хватает монет');
      const claimCode = `DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      state = {
        ...state,
        coins: state.coins - item.priceCoins,
        shopItems: state.shopItems.map((i) =>
          i.id === itemId ? { ...i, stockLeft: i.stockLeft - 1 } : i,
        ),
        orders: [
          {
            id: claimCode,
            itemId: item.id,
            title: item.title,
            claimCode,
            priceCoins: item.priceCoins,
            status: 'new',
            createdAt: Date.now(),
          },
          ...state.orders,
        ],
        stats: { ...state.stats, ordersCount: state.stats.ordersCount + 1 },
      };
      return { snapshot: snap(), claimCode };
    },
    async toggleDecoration(id) {
      const owned = new Set(state.ownedDecorationIds);
      if (owned.has(id)) owned.delete(id);
      else owned.add(id);
      state = { ...state, ownedDecorationIds: [...owned] };
      return snap();
    },
    async grantAllDecorations() {
      state = { ...state, ownedDecorationIds: state.decorations.map((d) => d.id) };
      return snap();
    },
    async reset() {
      state = initialState();
      return snap();
    },
  };
}
