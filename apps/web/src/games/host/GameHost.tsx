import { useEffect, useRef, useState } from 'react';
import { GameEventBus, type GameFinishPayload } from './eventBus';
import type { GameEngineId } from '../registry';

interface Props {
  engine: GameEngineId;
  onFinish: (payload: GameFinishPayload) => void;
  onQuit?: () => void;
}

type Status = 'loading' | 'ready' | 'error';

/** React-обёртка над Phaser. Монтирует холст, ставит игру на паузу при сворачивании
 *  вкладки и корректно уничтожает игру при выходе (в том числе в StrictMode). */
export function GameHost({ engine, onFinish, onQuit }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('loading');

  // Актуальные обработчики без перезапуска игры.
  const finishRef = useRef(onFinish);
  const quitRef = useRef(onQuit);
  finishRef.current = onFinish;
  quitRef.current = onQuit;

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    let disposed = false;
    let game: import('phaser').Game | null = null;
    const bus = new GameEventBus();
    bus.on('ready', () => !disposed && setStatus('ready'));
    bus.on('finish', (p) => finishRef.current(p));
    bus.on('quit', () => quitRef.current?.());

    setStatus('loading');
    import('./createGame')
      .then(({ createGame }) => createGame({ parent, engine, bus }))
      .then((g) => {
        if (disposed) g.destroy(true);
        else game = g;
      })
      .catch(() => !disposed && setStatus('error'));

    const onVisibility = () => {
      if (!game) return;
      if (document.hidden) game.pause();
      else game.resume();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      bus.clear();
      game?.destroy(true);
      game = null;
    };
  }, [engine]);

  return (
    <div className="game-host" ref={containerRef}>
      {status === 'loading' && <div className="game-host__status">Загружаем игру…</div>}
      {status === 'error' && (
        <div className="game-host__status">Не удалось загрузить игру. Проверь соединение.</div>
      )}
    </div>
  );
}
