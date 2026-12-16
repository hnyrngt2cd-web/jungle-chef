import type { DecorationSlot } from '@/shared/domain/types';

/** Геометрия сцены комнаты: базовый ассет room_empty.svg — 600×800.
 *  Слоты задаются в пикселях этой сцены и превращаются в доли через pxSlot():
 *  одна единица длины на всю комнату, поэтому ширина и высота сцены не путаются. */

export const STAGE_WIDTH = 600;
export const STAGE_HEIGHT = 800;

/** Слот из пикселей базовой сцены: x, y — левый верхний угол, w, h — размер ассета. */
export function pxSlot(
  x: number,
  y: number,
  w: number,
  h: number,
  zIndex: number,
): DecorationSlot {
  return {
    x: x / STAGE_WIDTH,
    y: y / STAGE_HEIGHT,
    w: w / STAGE_WIDTH,
    aspect: w / h,
    zIndex,
  };
}

/** Ёлка: ассет tree_empty.svg 200×300, стоит на ковре, центр по оси ковра (x≈300). */
export const TREE_SLOT: DecorationSlot = pxSlot(196, 400, 204, 306, 10);

/** Горилла-маскот: ассет gorilla.svg 200×240, справа у камина. */
export const GORILLA_SLOT: DecorationSlot = pxSlot(372, 574, 162, 194, 20);

/** Слот украшения, нарисованного в системе координат ёлки (200×300): кладётся поверх неё один в один. */
export function slotOnTree(zIndex: number): DecorationSlot {
  return { ...TREE_SLOT, zIndex };
}
