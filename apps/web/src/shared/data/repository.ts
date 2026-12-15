import type { GameSnapshot } from '@/shared/domain/types';

/** Граница между интерфейсом и серверной логикой.
 *  UI работает только с этим интерфейсом. Сейчас реализация демонстрационная (data/demo),
 *  позже её заменит HTTP-клиент к API. Правил экономики в UI быть не должно. */
export interface GameRepository {
  loadSnapshot(): Promise<GameSnapshot>;
  claimDailyBonus(): Promise<{ snapshot: GameSnapshot; reward: number }>;
  /** Покупка товара: монеты и остаток склада списывает сервер, клиент только просит */
  createOrder(itemId: string): Promise<{ snapshot: GameSnapshot; claimCode: string }>;
}

/** Инструменты только для демо-режима (в серверной реализации отсутствуют). */
export interface DemoControls {
  toggleDecoration(id: string): Promise<GameSnapshot>;
  grantAllDecorations(): Promise<GameSnapshot>;
  reset(): Promise<GameSnapshot>;
}
