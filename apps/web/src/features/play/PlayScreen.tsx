import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { GameHost } from '@/games/host/GameHost';
import type { GameFinishPayload } from '@/games/host/eventBus';
import { getGame } from '@/games/registry';
import {
  completeLevel,
  errorText,
  nextLevel,
  readSession,
  startLevel,
  type CompleteLevelResult,
  type LevelParams,
  type StartLevelResult,
} from '@/shared/api/supabase';
import { useGameState } from '@/shared/data/GameStateProvider';
import { Button } from '@/shared/ui/Button';

/** Экран уровня. Уровень, seed, списание энергии и награды определяет только сервер:
 *  next_level выдаёт параметры, start_level закрывает пробег, complete_level начисляет
 *  монеты и украшения. Клиент просит и показывает, но ничего не считает. */
export default function PlayScreen() {
  const { gameId } = useParams();
  const game = getGame(gameId);
  const { snapshot, refresh } = useGameState();
  const token = readSession()?.token ?? null;

  const [params, setParams] = useState<LevelParams | null>(null);
  const [run, setRun] = useState<StartLevelResult | null>(null);
  const [result, setResult] = useState<CompleteLevelResult | null>(null);
  const [finish, setFinish] = useState<GameFinishPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [runKey, setRunKey] = useState(0);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!game || !token || run) return;
    let alive = true;
    setParams(null);
    setError('');
    nextLevel(token, game.id).then(
      (p) => {
        if (alive) setParams(p);
      },
      (e: unknown) => {
        if (alive) setError(errorText(e));
      },
    );
    return () => {
      alive = false;
    };
  }, [game, token, run, reload]);

  const start = async () => {
    if (!token || !params) return;
    setBusy(true);
    setError('');
    try {
      const started = await startLevel(token, params.levelId);
      setRun(started);
      setFinish(null);
      setResult(null);
      setRunKey((k) => k + 1);
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const onFinish = useCallback(
    (payload: GameFinishPayload) => {
      setFinish(payload);
      if (!token || !run) return;
      const raw = Number(payload.clientSummary.taps ?? 0);
      setBusy(true);
      completeLevel(token, run.levelRunId, Number.isFinite(raw) ? raw : 0, [], true)
        .then(async (r) => {
          setResult(r);
          await refresh();
        })
        .catch((e: unknown) => setError(errorText(e)))
        .finally(() => setBusy(false));
    },
    [token, run, refresh],
  );

  const again = () => {
    setRun(null);
    setFinish(null);
    setResult(null);
    setError('');
    setReload((n) => n + 1);
  };

  if (!game) return <Navigate to="/map" replace />;

  const decorationTitle = result?.decorationGranted
    ? snapshot.decorations.find((d) => d.id === result.decorationGranted)?.title ??
      result.decorationGranted
    : null;
  const unlockedTitle = result?.pointUnlocked
    ? getGame(result.pointUnlocked)?.title ?? result.pointUnlocked
    : null;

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
        {token ? (
          run ? (
            <>
              <GameHost
                key={runKey}
                engine={game.id}
                onFinish={onFinish}
                onQuit={() => setFinish(null)}
              />
              {finish && (
                <div
                  className="overlay"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Уровень завершён"
                >
                  <div className="overlay__card">
                    <h2>
                      {result
                        ? result.completed
                          ? 'Уровень пройден'
                          : 'Попытка закрыта'
                        : 'Сверяем результат…'}
                    </h2>
                    {result && (
                      <ul className="collection">
                        {result.coinsEarned > 0 && (
                          <li className="collection__row collection__row--got">
                            <span className="collection__text">
                              <span className="collection__title">Монеты</span>
                              <span className="collection__desc">Начислено сервером</span>
                            </span>
                            <span className="collection__state">+{result.coinsEarned}</span>
                          </li>
                        )}
                        {decorationTitle && (
                          <li className="collection__row collection__row--got">
                            <span className="collection__text">
                              <span className="collection__title">Украшение</span>
                              <span className="collection__desc">Вернулось в комнату</span>
                            </span>
                            <span className="collection__state">{decorationTitle}</span>
                          </li>
                        )}
                        {result.pointCompleted && (
                          <li className="collection__row collection__row--got">
                            <span className="collection__text">
                              <span className="collection__title">Точка пройдена</span>
                              <span className="collection__desc">Все уровни этой игры закрыты</span>
                            </span>
                          </li>
                        )}
                        {unlockedTitle && (
                          <li className="collection__row collection__row--got">
                            <span className="collection__text">
                              <span className="collection__title">Открыта точка</span>
                              <span className="collection__desc">Новая игра на карте</span>
                            </span>
                            <span className="collection__state">{unlockedTitle}</span>
                          </li>
                        )}
                        {result.coinsEarned === 0 &&
                          !decorationTitle &&
                          !result.pointCompleted &&
                          !unlockedTitle && (
                            <li className="collection__row">
                              <span className="collection__text">
                                <span className="collection__desc">
                                  Повторное прохождение: награда не начисляется, идёт только
                                  статистика.
                                </span>
                              </span>
                            </li>
                          )}
                      </ul>
                    )}
                    {error && (
                      <p className="note note--error" role="alert">
                        {error}
                      </p>
                    )}
                    <Button className="btn--block" onClick={again} disabled={busy}>
                      {busy ? 'Считаем…' : 'Ещё раз'}
                    </Button>
                    <Link to="/map" className="btn btn--secondary btn--block">
                      Вернуться на карту
                    </Link>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div
              className="overlay"
              role="dialog"
              aria-modal="true"
              aria-label="Параметры уровня"
            >
              <div className="overlay__card">
                {params ? (
                  <>
                    <h2>
                      Уровень {params.number}: {params.title}
                    </h2>
                    <p className="note">
                      Цель: {params.targetScore} очков
                      {params.moveLimit != null ? ` · ходов: ${params.moveLimit}` : ''}
                      {params.timeLimitSec != null ? ` · время: ${params.timeLimitSec} с` : ''}
                    </p>
                    <p className="note note--dim">
                      Энергия: {snapshot.energy.current}/{snapshot.energy.max}. Запуск уровня
                      списывает {params.energyCost}.
                    </p>
                    <Button
                      className="btn--block"
                      onClick={start}
                      disabled={busy || snapshot.energy.current < params.energyCost}
                    >
                      {busy
                        ? 'Запускаем…'
                        : snapshot.energy.current < params.energyCost
                          ? 'Нет энергии'
                          : `Начать (−${params.energyCost} энергии)`}
                    </Button>
                  </>
                ) : error ? (
                  <p className="note note--error" role="alert">
                    {error}
                  </p>
                ) : (
                  <p className="note note--dim">Готовим уровень…</p>
                )}
                {params && error && (
                  <p className="note note--error" role="alert">
                    {error}
                  </p>
                )}
                <Link to="/map" className="btn btn--secondary btn--block">
                  На карту
                </Link>
              </div>
            </div>
          )
        ) : (
          <>
            <GameHost key={runKey} engine={game.id} onFinish={(p) => setFinish(p)} />
            {finish && (
              <div className="overlay" role="dialog" aria-modal="true" aria-label="Игра завершена">
                <div className="overlay__card">
                  <h2>Phaser работает</h2>
                  <p>
                    Демо-режим: монет и украшений за этот раунд нет. В серверном режиме уровень
                    запускает сервер и он же начисляет награды.
                  </p>
                  <Button
                    className="btn--block"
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
          </>
        )}
      </div>
    </div>
  );
}
