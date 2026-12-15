import { useCallback, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { GameHost } from '@/games/host/GameHost';
import { getGame } from '@/games/registry';
import { Button } from '@/shared/ui/Button';
import type { GameFinishPayload } from '@/games/host/eventBus';

/** Полноэкранный экран игры. Запускает Phaser через GameHost.
 *  Результат здесь не используется для наград: их определит сервер. */
export default function PlayScreen() {
  const { gameId } = useParams();
  const game = getGame(gameId);
  const [finish, setFinish] = useState<GameFinishPayload | null>(null);
  const [runKey, setRunKey] = useState(0);

  const onFinish = useCallback((p: GameFinishPayload) => setFinish(p), []);
  const onQuit = useCallback(() => setFinish(null), []);

  if (!game) return <Navigate to="/map" replace />;

  return (
    <div className="game-screen">
      <div className="game-screen__bar">
        <Link to="/map" className="btn btn--ghost">
          ← Карта
        </Link>
        <span className="game-screen__title">{game.title}</span>
        <span className="game-screen__spacer" aria-hidden="true" />
      </div>
      <div className="game-screen__stage">
        <GameHost key={runKey} engine={game.id} onFinish={onFinish} onQuit={onQuit} />
        {finish && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="Игра завершена">
            <div className="overlay__card">
              <h2>Phaser работает</h2>
              <p>
                Это тест подключения: монет и украшений за него нет. Награды позже будет
                определять только сервер.
              </p>
              <Button
                onClick={() => {
                  setFinish(null);
                  setRunKey((k) => k + 1);
                }}
              >
                Ещё раз
              </Button>
              <Link to="/map" className="btn btn--secondary btn--block">
                Вернуться на карту
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
