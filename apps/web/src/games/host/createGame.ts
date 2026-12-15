import Phaser from 'phaser';
import { getGame } from '../registry';
import { BRIDGE_KEY, type GameBridge } from './types';
import type { GameEngineId } from '../registry';
import type { GameEventBus } from './eventBus';

interface Options {
  parent: HTMLElement;
  engine: GameEngineId;
  bus: GameEventBus;
}

/** Создаёт экземпляр Phaser внутри переданного элемента. Не знает про сеть. */
export async function createGame({ parent, engine, bus }: Options): Promise<Phaser.Game> {
  const def = getGame(engine);
  if (!def) throw new Error(`Неизвестная игра: ${engine}`);
  const { default: SceneClass } = await def.loadScene();

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0a1f19',
    scale: {
      mode: Phaser.Scale.RESIZE, // размер всегда равен размеру контейнера
      width: '100%',
      height: '100%',
    },
    input: { activePointers: 3 },
    render: { antialias: true, roundPixels: true },
    disableContextMenu: true,
    scene: [SceneClass],
  });

  const bridge: GameBridge = { engine, title: def.title, bus };
  game.registry.set(BRIDGE_KEY, bridge);
  return game;
}
