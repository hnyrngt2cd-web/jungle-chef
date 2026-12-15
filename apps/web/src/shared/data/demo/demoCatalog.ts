import type { DecorationDef, ShopCategory, ShopItem } from '@/shared/domain/types';

/** ДЕМО-ДАННЫЕ. Не финальный контент: реальные украшения, товары и цены определит
 *  административная панель и экономическая модель. */

export const DEMO_DECORATIONS: readonly DecorationDef[] = [
  { id: 'garland_wall', title: 'Гирлянда на стене', description: 'Хвойная гирлянда с бантами', assetId: 'deco.garland_wall',
    slot: { x: 0.04, y: 0.03, w: 0.92, aspect: 920 / 120, zIndex: 2 }, accent: '#2f8a52' },
  { id: 'wreath_window', title: 'Венок на окне', description: 'Рождественский венок', assetId: 'deco.wreath_window',
    slot: { x: 0.107, y: 0.13, w: 0.17, aspect: 1, zIndex: 3 }, accent: '#4fb374' },
  { id: 'fireplace_fire', title: 'Огонь в камине', description: 'Тёплый огонь в очаге', assetId: 'deco.fireplace_fire',
    slot: { x: 0.742, y: 0.475, w: 0.142, aspect: 85 / 120, zIndex: 3 }, accent: '#f57c2a' },
  { id: 'stocking_fireplace', title: 'Носок у камина', description: 'Новогодний носок для подарков', assetId: 'deco.stocking_fireplace',
    slot: { x: 0.72, y: 0.262, w: 0.1, aspect: 0.6, zIndex: 4 }, accent: '#d1323f' },
  { id: 'candles_table', title: 'Свечи на столике', description: 'Три свечи с хвоей', assetId: 'deco.candles_table',
    slot: { x: 0.1, y: 0.7125, w: 0.117, aspect: 1, zIndex: 4 }, accent: '#f4f7f2' },
  { id: 'tree_lights', title: 'Огни на ёлке', description: 'Разноцветная гирлянда', assetId: 'deco.tree_lights',
    slot: { x: 0.25, y: 0.499, w: 0.34, aspect: 200 / 300, zIndex: 11 }, accent: '#5fb3ff' },
  { id: 'tree_balls_red', title: 'Красные шары', description: 'Шесть красных шаров', assetId: 'deco.tree_balls_red',
    slot: { x: 0.25, y: 0.499, w: 0.34, aspect: 200 / 300, zIndex: 12 }, accent: '#d1323f' },
  { id: 'tree_balls_gold', title: 'Золотые шары', description: 'Девять золотых шаров', assetId: 'deco.tree_balls_gold',
    slot: { x: 0.25, y: 0.499, w: 0.34, aspect: 200 / 300, zIndex: 12 }, accent: '#f5b83d' },
  { id: 'tree_star', title: 'Звезда на ёлке', description: 'Звезда на верхушке', assetId: 'deco.tree_star',
    slot: { x: 0.25, y: 0.499, w: 0.34, aspect: 200 / 300, zIndex: 13 }, accent: '#f5b83d' },
  { id: 'gifts_under_tree', title: 'Подарки под ёлкой', description: 'Четыре коробки с бантами', assetId: 'deco.gifts_under_tree',
    slot: { x: 0.15, y: 0.78, w: 0.5, aspect: 3, zIndex: 14 }, accent: '#f5b83d' },
];

export const DEMO_SHOP_CATEGORIES: readonly ShopCategory[] = [
  { id: 'food', title: 'Еда' },
  { id: 'drinks', title: 'Напитки' },
  { id: 'combo', title: 'Комбо' },
  { id: 'merch', title: 'Мерч' },
  { id: 'special', title: 'Подарки' },
];

export const DEMO_SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'demo-shawarma', categoryId: 'food', title: 'Праздничная шаурма', priceCoins: 120, stockLeft: 24, assetId: 'shop.shawarma',
    description: 'Демо-позиция. Реальный ассортимент появится после расчёта экономики.',
    terms: 'Получить в заведении по коду заказа.' },
  { id: 'demo-drink', categoryId: 'drinks', title: 'Новогодний напиток', priceCoins: 80, stockLeft: 40, assetId: 'shop.drink',
    description: 'Демо-позиция для проверки карточки товара.', terms: 'Получить в заведении по коду заказа.' },
  { id: 'demo-chocolate', categoryId: 'drinks', title: 'Горячий шоколад', priceCoins: 90, stockLeft: 3, assetId: 'shop.drink',
    description: 'Демо-позиция с малым остатком.', terms: 'Получить в заведении по коду заказа.' },
  { id: 'demo-combo', categoryId: 'combo', title: 'Комбо «Горилла»', priceCoins: 200, stockLeft: 12, assetId: 'shop.combo',
    description: 'Демо-комбо: основное блюдо и напиток.', terms: 'Получить в заведении по коду заказа.' },
  { id: 'demo-mug', categoryId: 'merch', title: 'Фирменная кружка', priceCoins: 350, stockLeft: 8, assetId: 'shop.mug',
    description: 'Демо-позиция мерча.', terms: 'Выдаётся в заведении, пока есть в наличии.' },
  { id: 'demo-gift', categoryId: 'special', title: 'Подарочный набор', priceCoins: 600, stockLeft: 2, assetId: 'shop.gift',
    description: 'Демо-позиция главного приза.', terms: 'Количество ограничено. Выдача в заведении.' },
];
