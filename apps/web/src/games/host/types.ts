import type { GameEngineId } from '../registry';
import type { GameEventBus } from './eventBus';

/** Данные, которые React передаёт в Phaser через game.registry под ключом "bridge".
 *  Позже сюда добавятся параметры уровня и seed, полученные от сервера. */
export interface GameBridge {
  engine: GameEngineId;
  title: string;
  bus: GameEventBus;
}

export const BRIDGE_KEY = 'bridge';
