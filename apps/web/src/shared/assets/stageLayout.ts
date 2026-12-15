import type { DecorationSlot } from '@/shared/domain/types';

/** Геометрия сцены комнаты: базовый ассет room_empty.svg — 600×800.
 *  Слоты заданы в долях размеров сцены, поэтому одно место правды:
 *  украшения (demoCatalog) и RoomStage берут координаты отсюда и не расходятся. */

export const STAGE_WIDTH = 600;
export const STAGE_HEIGHT = 800;

/** Ёлка: ассет 200×300, стоит на ковре по центру комнаты. */
export const TREE_SLOT: DecorationSlot = {
  x: 0.25,
  y: 0.499,
  w: 0.34,
  aspect: 200 / 300,
  zIndex: 10,
};

/** Высота ёлки в долях сцены (для украшений, привязанных к её низу). */
export const TREE_HEIGHT = TREE_SLOT.w / TREE_SLOT.aspect;

/** Горилла-маскот: правая часть комнаты, у камина. */
export const GORILLA_SLOT: DecorationSlot = {
  x: 0.62,
  y: 0.7175,
  w: 0.27,
  aspect: 200 / 240,
  zIndex: 20,
};

/** Слот поверх ассета ёлки: рисунок игрушки нарисован в тех же 200×300. */
export function slotOnTree(zIndex: number): DecorationSlot {
  return { ...TREE_SLOT, zIndex };
}
