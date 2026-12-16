import type { GameEngineId } from '../registry';

/** Итог, который сцена сообщает React-слою. Это ТОЛЬКО клиентская сводка:
 *  награду определяет сервер, клиентские числа для начислений не используются. */
export interface GameFinishPayload {
  engine: GameEngineId;
  clientSummary: Record<string, number | string | boolean>;
}

export interface GameEvents {
  ready: { engine: GameEngineId };
  finish: GameFinishPayload;
  quit: { engine: GameEngineId };
}

type Handler<T> = (payload: T) => void;

/** Минимальная типизированная шина событий между Phaser и React. */
export class GameEventBus {
  // Внутреннее хранилище не типизируется по событиям; типы гарантируют on/emit.
  private handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

  on<K extends keyof GameEvents>(event: K, handler: Handler<GameEvents[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    const stored = handler as Handler<never>;
    set.add(stored);
    return () => set.delete(stored);
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    this.handlers.get(event)?.forEach((h) => (h as Handler<GameEvents[K]>)(payload));
  }

  clear(): void {
    this.handlers.clear();
  }
}
