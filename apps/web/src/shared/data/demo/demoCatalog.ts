import type { DecorationDef, DecorationSlot } from '../domain/types';

const TREE_X = 0.25;
const TREE_TOP = 0.499;
const TREE_H = 0.34 * (300 / 200);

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
    slot: onTree(0.055, 0.17, 0.18, 1, 12),
    accent: '#d1323f',
  },
  {
    id: 'balloons_gold',
    title: 'Золотые шары',
    description: 'Тёплое золото на ветках.',
    assetId: 'room.deco.balloons_gold',
    slot: onTree(0.755, 0.2, 0.18, 1, 12),
    accent: '#f5b83d',
  },
  {
    id: 'tree_lights',
    title: 'Гирлянда на ёлке',
    description: 'Огоньки по всей ёлке: сразу становится уютно.',
    assetId: 'room.deco.tree_lights',
    slot: onTree(0.02, 0.09, 0.9, 200 / 300, 13),
    accent: '#ffe58a',
  },
  {
    id: 'tree_star',
    title: 'Звезда',
    description: 'Верхушка-звезда завершает ёлку.',
    assetId: 'room.deco.tree_star',
    slot: onTree(0.245, -0.02, 0.28, 1, 14),
    accent: '#f5b83d',
  },
  {
    id: 'gifts_under_tree',
    title: 'Подарки под ёлкой',
    description: 'Коробки под ёлкой — уже почти праздник.',
    assetId: 'room.deco.gifts_under_tree',
    slot: { x: TREE_X - 0.03, y: TREE_TOP + TREE_H - 0.045, w: 0.44, aspect: 200 / 110, zIndex: 16 },
    accent: '#d1323f',
  },
  {
    id: 'garland_wall',
    title: 'Гирлянда на стене',
    description: 'Гирлянда через всю стену.',
    assetId: 'room.deco.garland_wall',
    slot: { x: 0, y: 0.03, w: 1, aspect: 600 / 130, zIndex: 6 },
    accent: '#3e9b5f',
  },
  {
    id: 'wreath_window',
    title: 'Венок на окне',
    description: 'Венок висит на окне справа.',
    assetId: 'room.deco.wreath_window',
    slot: { x: 0.66, y: 0.16, w: 0.22, aspect: 1, zIndex: 7 },
    accent: '#3e9b5f',
  },
  {
    id: 'fireplace_fire',
    title: 'Огонь в камине',
    description: 'Камин зажжён, комната светлеет.',
    assetId: 'room.deco.fireplace_fire',
    slot: { x: 0.045, y: 0.62, w: 0.34, aspect: 200 / 170, zIndex: 8 },
    accent: '#ff8a3d',
  },
  {
    id: 'stocking_fireplace',
    title: 'Носок у камина',
    description: 'Новогодний носок ждёт подарка.',
    assetId: 'room.deco.stocking_fireplace',
    slot: { x: 0.06, y: 0.55, w: 0.15, aspect: 100 / 150, zIndex: 9 },
    accent: '#d1323f',
  },
  {
    id: 'candles_table',
    title: 'Свечи на столе',
    description: 'Тёплый свет на столе.',
    assetId: 'room.deco.candles_table',
    slot: { x: 0.69, y: 0.66, w: 0.16, aspect: 100 / 150, zIndex: 9 },
    accent: '#f5b83d',
  },
];
