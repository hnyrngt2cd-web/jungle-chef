import type { DecorationDef, ShopCategory, ShopItem } from '@/shared/domain/types';
import { pxSlot, slotOnTree } from '@/shared/assets/stageLayout';

/* Слоты заданы в пикселях базовой сцены room_empty.svg (600×800) и переводятся
   в доли через pxSlot — одна система координат на всю комнату.
   Шары, гирлянда и звезда нарисованы в системе ёлки (200×300) и кладутся слоем
   ровно поверх неё (slotOnTree). Значения сверены с геометрией room_empty.svg. */

/** Модульный набор: каждое украшение — отдельный объект со своим слотом.
 *  Включается после награды (`reward_code` на сервере). Временный демо-ассортимент. */
export const DEMO_DECORATIONS: DecorationDef[] = [
  {
    id: 'balloons_red',
    title: 'Красные шары',
    description: 'Классические красные шары для ёлки.',
    assetId: 'room.deco.balloons_red',
    slot: slotOnTree(12),
    accent: '#d1323f',
  },
  {
    id: 'balloons_gold',
    title: 'Золотые шары',
    description: 'Тёплое золото на ветках.',
    assetId: 'room.deco.balloons_gold',
    slot: slotOnTree(12),
    accent: '#f5b83d',
  },
  {
    id: 'tree_lights',
    title: 'Гирлянда на ёлке',
    description: 'Огоньки по всей ёлке: сразу становится уютно.',
    assetId: 'room.deco.tree_lights',
    slot: slotOnTree(13),
    accent: '#ffe58a',
  },
  {
    id: 'tree_star',
    title: 'Звезда',
    description: 'Верхушка-звезда завершает ёлку.',
    assetId: 'room.deco.tree_star',
    slot: slotOnTree(14),
    accent: '#f5b83d',
  },
  {
    id: 'gifts_under_tree',
    title: 'Подарки под ёлкой',
    description: 'Коробки под ёлкой — уже почти праздник.',
    assetId: 'room.deco.gifts_under_tree',
    // ассет 300×100: 150 px ширины, низ на ковре перед стволом (ствол кончается на y≈695)
    slot: pxSlot(225, 698, 150, 50, 16),
    accent: '#d1323f',
  },
  {
    id: 'garland_wall',
    title: 'Гирлянда на стене',
    description: 'Гирлянда через всю стену.',
    assetId: 'room.deco.garland_wall',
    // ассет 920×120 растянут на всю стену: 600×78, банты не обрезаны верхом
    slot: pxSlot(0, 18, 600, 78, 6),
    accent: '#3e9b5f',
  },
  {
    id: 'wreath_window',
    title: 'Венок на окне',
    description: 'Венок висит на окне слева.',
    assetId: 'room.deco.wreath_window',
    // стекло окна на базе: x 48–182, y 68–242, центр (115, 152)
    slot: pxSlot(63, 100, 104, 104, 7),
    accent: '#3e9b5f',
  },
  {
    id: 'fireplace_fire',
    title: 'Огонь в камине',
    description: 'Камин зажжён, комната светлеет.',
    assetId: 'room.deco.fireplace_fire',
    // топка на базе: x 445–530, верх 330, под 500; огонь стоит на дровах (y≈490)
    slot: pxSlot(445, 372, 84, 119, 8),
    accent: '#ff8a3d',
  },
  {
    id: 'stocking_fireplace',
    title: 'Носок у камина',
    description: 'Новогодний носок ждёт подарка.',
    assetId: 'room.deco.stocking_fireplace',
    // полка камина на базе: x 403–572, y 205–229 — носок висит с неё на кирпич
    slot: pxSlot(406, 207, 48, 80, 9),
    accent: '#d1323f',
  },
  {
    id: 'candles_table',
    title: 'Свечи на столе',
    description: 'Тёплый свет на столе.',
    assetId: 'room.deco.candles_table',
    // столешница на базе: x 28–162, y 636–651, центр (95, 638)
    slot: pxSlot(60, 574, 70, 70, 9),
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
