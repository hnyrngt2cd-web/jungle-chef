/** Реестр ассетов: единственный источник адресов файлов.
 *  Ключ вида "room.deco.fireplace_fire" → /assets/room/deco/fireplace_fire.svg.
 *  Путь отдаётся с базой из env.assetsBaseUrl, чтобы ассеты можно было вынести в CDN. */
import { env } from '@/shared/config/env';

const FILES = {
  'room.base': 'room/base/room_empty.svg',
  'room.tree_empty': 'room/base/tree_empty.svg',
  'room.gorilla': 'room/char/gorilla.svg',
  'room.deco.balloons_red': 'room/deco/tree_balls_red.svg',
  'room.deco.balloons_gold': 'room/deco/tree_balls_gold.svg',
  'room.deco.tree_lights': 'room/deco/tree_lights.svg',
  'room.deco.tree_star': 'room/deco/tree_star.svg',
  'room.deco.gifts_under_tree': 'room/deco/gifts_under_tree.svg',
  'room.deco.garland_wall': 'room/deco/garland_wall.svg',
  'room.deco.wreath_window': 'room/deco/wreath_window.svg',
  'room.deco.fireplace_fire': 'room/deco/fireplace_fire.svg',
  'room.deco.stocking_fireplace': 'room/deco/stocking_fireplace.svg',
  'room.deco.candles_table': 'room/deco/candles_table.svg',
  'map.bg': 'map/map_bg.svg',
  'shop.gift': 'shop/gift.svg',
  'shop.combo': 'shop/combo.svg',
  'shop.mug': 'shop/mug.svg',
  'shop.shawarma': 'shop/shawarma.svg',
  'shop.drink': 'shop/drink.svg',
} as const satisfies Record<string, string>;

export type AssetId = keyof typeof FILES;

export function assetUrl(id: AssetId): string {
  // assetsBaseUrl по умолчанию '/assets', поэтому путь берём как есть: иначе получается /assets/assets/…
  const base = env.assetsBaseUrl.replace(/\/+$/, '');
  const dir = base === '' || base.endsWith('/assets') ? base : `${base}/assets`;
  return `${dir}/${FILES[id]}`;
}

export const isAssetId = (id: string): id is AssetId => id in FILES;
