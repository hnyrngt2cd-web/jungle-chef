import type { DecorationDef, DecorationSlot, ShopCategory, ShopItem } from '@/shared/domain/types';

const TREE_X = 0.25;
const TREE_TOP = 0.5;
const TREE_W = 0.34;
/** Высота ёлки в долях сцены: ассет 200×300 при ширине 0.34 → 0.34 * 1.5 */
const TREE_H = TREE_W * (300 / 200);

/** Слот игрушки на ёлке в долях сцены: x/y — левый верхний угол, w — доля ширины. */
function onTree(x: number, y: number, w: number, aspect: number, zIndex: number): DecorationSlot {
  return { x: TREE_X + x, y: TREE_TOP + y, w, aspect, zIndex };
}

/** Модульный набор: каждое украшение — отдельный объект со своим слотом.
 *  Включается после награды (`reward_code` на сервере). Временный демо-ассортимент. */
export const DEMO_DECORATIONS: DecorationDef[] = [
  {
    id: 'balloons_red',
    title: 'Красные шары',
    description: 'Классические красные шары для ёлки.',
    assetId: 'room.deco.balloons_red',
    slot: onTree(0, 0, TREE_W, (200 / 300), 12),
    accent: '#d1323f',
  },
  {
    id: 'balloons_gold',
    title: 'Золотые шары',
    description: 'Тёплое золото на ветках.',
    assetId: 'room.deco.balloons_gold',
    slot: onTree(0, 0, TREE_W, (200 / 300), 12),
    accent: '#f5b83d',
  },
  {
    id: 'tree_lights',
    title: 'Гирлянда на ёлке',
    description: 'Огоньки по всей ёлке: сразу становится уютно.',
    assetId: 'room.deco.tree_lights',
    slot: onTree(0, 0, TREE_W, (200 / 300), 13),
    accent: '#ffe58a',
  },
  {
    id: 'tree_star',
    title: 'Звезда',
    description: 'Верхушка-звезда завершает ёлку.',
    assetId: 'room.deco.tree_star',
    slot: onTree(0.22, -0.055, 0.56, (200 / 300), 14),
    accent: '#f5b83d',
  },
  {
    id: 'gifts_under_tree',
    title: 'Подарки под ёлкой',
    description: 'Коробки под ёлкой — уже почти праздник.',
    assetId: 'room.deco.gifts_under_tree',
    slot: { x: TREE_X - 0.05, y: TREE_TOP + TREE_H - 0.115, w: 0.44, aspect: 300 / 100, zIndex: 16 },
    accent: '#d1323f',
  },
  {
    id: 'garland_wall',
    title: 'Гирлянда на стене',
    description: 'Гирлянда через всю стену.',
    assetId: 'room.deco.garland_wall',
    slot: { x: -0.02, y: 0.015, w: 1.04, aspect: 920 / 120, zIndex: 6 },
    accent: '#3e9b5f',
  },
  {
    id: 'wreath_window',
    title: 'Венок на окне',
    description: 'Венок висит на окне справа.',
    assetId: 'room.deco.wreath_window',
    slot: { x: 0.055, y: 0.12, w: 0.2, aspect: 1, zIndex: 7 },
    accent: '#3e9b5f',
  },
  {
    id: 'fireplace_fire',
    title: 'Огонь в камине',
    description: 'Камин зажжён, комната светлеет.',
    assetId: 'room.deco.fireplace_fire',
    slot: { x: 0.42, y: 0.585, w: 0.13, aspect: 85 / 120, zIndex: 8 },
    accent: '#ff8a3d',
  },
  {
    id: 'stocking_fireplace',
    title: 'Носок у камина',
    description: 'Новогодний носок ждёт подарка.',
    assetId: 'room.deco.stocking_fireplace',
    slot: { x: 0.505, y: 0.512, w: 0.105, aspect: 60 / 100, zIndex: 9 },
    accent: '#d1323f',
  },
  {
    id: 'candles_table',
    title: 'Свечи на столе',
    description: 'Тёплый свет на столе.',
    assetId: 'room.deco.candles_table',
    slot: { x: 0.085, y: 0.735, w: 0.115, aspect: 1, zIndex: 9 },
    accent: '#f5b83d',
  },
];

/** Категории магазина. Демо-ассортимент: реальные позиции и цены появятся после расчёта экономики. */
export const DEMO_SHOP_CATEGORIES: ShopCategory[] = [
  { id: 'food', title: 'Еда' },
  { id: 'drinks', title: 'Напитки' },
  { id: 'combo', title: 'Комбо' },
  { id: 'merch', title: 'Сувениры' },
  { id: 'special', title: 'Особое' },
];

export const DEMO_SHOP_ITEMS: ShopItem[] = [
  {
    id: 'shawarma',
    categoryId: 'food',
    title: 'Шаурма Jungle Chef',
    description: 'Фирменная шаурма на кассе партнёра: выдаётся по коду из заказа.',
    terms: 'Один код — одна шаурма. Действует в точках-партнёрах события.',
    priceCoins: 900,
    stockLeft: 24,
    assetId: 'shop.shawarma',
  },
  {
    id: 'mug',
    categoryId: 'merch',
    title: 'Кружка «Горилла»',
    description: 'Керамическая кружка с маскотом. Забирается на кассе заведения.',
    terms: 'Выдача в пределах события, пока есть наличие.',
    priceCoins: 1200,
    stockLeft: 12,
    assetId: 'shop.mug',
  },
  {
    id: 'drink',
    categoryId: 'drinks',
    title: 'Лимонад «Хвойный»',
    description: 'Мандарин и хвоя — вкус новогодней кухни.',
    terms: 'Один код — один напиток 0,5 л.',
    priceCoins: 300,
    stockLeft: 40,
    assetId: 'shop.drink',
  },
  {
    id: 'combo',
    categoryId: 'combo',
    title: 'Комбо «Ёлки-палки»',
    description: 'Шаурма, лимонад и картошка одним кодом.',
    terms: 'Комбо собирается на кассе партнёра, замены — на его усмотрение.',
    priceCoins: 1500,
    stockLeft: 18,
    assetId: 'shop.combo',
  },
  {
    id: 'gift',
    categoryId: 'special',
    title: 'Подарок-сюрприз',
    description: 'Коробка с подарком из серии «Christmas Rescue».',
    terms: 'Содержимое не выбирается. Выдача на кассе по коду.',
    priceCoins: 2200,
    stockLeft: 5,
    assetId: 'shop.gift',
  },
];
