import type Phaser from 'phaser';

/** Идентификаторы движков мини-игр (соответствуют mini_games.engine в БД). */
export type GameEngineId = 'match3' | 'memory' | 'catch' | 'hidden' | 'kitchen';

export interface GameDefinition {
  id: GameEngineId;
  title: string;
  description: string;
  /** Ленивая загрузка Phaser-сцены: код игры не попадает в первую загрузку. */
  loadScene: () => Promise<{ default: new () => Phaser.Scene }>;
}

// Пока все пять точек используют одну тестовую сцену подключения.
// Каждая игра получит собственную сцену на этапе мини-игр.
const sandbox = () => import('./sandbox/SandboxScene');

export const GAME_LIST: readonly GameDefinition[] = [
  { id: 'match3', title: 'Три в ряд', description: 'Собирай ряды украшений', loadScene: sandbox },
  { id: 'memory', title: 'Игра на память', description: 'Находи пары карточек', loadScene: sandbox },
  { id: 'catch', title: 'Поймай подарки', description: 'Лови подарки вместе с гориллой', loadScene: sandbox },
  { id: 'hidden', title: 'Поиск украшений', description: 'Найди спрятанное в комнате', loadScene: sandbox },
  { id: 'kitchen', title: 'Новогодняя кухня', description: 'Собери заказ Jungle Chef', loadScene: sandbox },
];

export function getGame(id: string | undefined): GameDefinition | undefined {
  return GAME_LIST.find((g) => g.id === id);
}
