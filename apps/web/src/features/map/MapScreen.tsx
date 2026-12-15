import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GAME_LIST, getGame, type GameEngineId } from '@/games/registry';
import { useGameState } from '@/shared/data/GameStateProvider';
import type { MapPointState, PointStatus } from '@/shared/domain/types';
import { Asset } from '@/shared/ui/Asset';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { BananaIcon, CheckIcon, LockIcon } from '@/shared/ui/icons';
import { ScreenHead } from '@/shared/ui/ScreenHead';
import { MAP_POSITIONS, MAP_VIEW, buildPath } from './mapLayout';
import { POINT_ICONS } from './pointIcons';

const STATUS_LABEL: Record<PointStatus, string> = {
  locked: 'Заблокирована',
  available: 'Доступна',
  completed: 'Пройдена',
  active: 'Активна',
};

export default function MapScreen() {
  const { snapshot } = useGameState();
  const [selected, setSelected] = useState<GameEngineId | null>(null);
  const points = snapshot.map;
  const sel = points.find((p) => p.engine === selected) ?? null;

  return (
    <>
      <ScreenHead title="Карта игр" hint="Проходи точки по порядку: новые открываются по мере успехов." />
      <div className="map">
        <Asset id="map.bg" className="map__bg" />
        <svg className="map__path" viewBox={`0 0 ${MAP_VIEW.w} ${MAP_VIEW.h}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={buildPath(points.map((p) => p.engine))} fill="none" stroke="#0a2a20" strokeWidth="26" strokeLinecap="round" />
          <path d={buildPath(points.map((p) => p.engine))} fill="none" stroke="#eaf4f2" strokeWidth="14" strokeLinecap="round" />
          <path d={buildPath(points.map((p) => p.engine))} fill="none" stroke="#f5b83d" strokeWidth="3" strokeDasharray="2 14" strokeLinecap="round" />
        </svg>
        {points.map((p, i) => (
          <MapPoint key={p.engine} point={p} index={i + 1} onSelect={() => setSelected(p.engine)} />
        ))}
      </div>
      <BottomSheet open={!!sel} title="Игровая точка" onClose={() => setSelected(null)}>
        {sel && <PointDetails point={sel} />}
      </BottomSheet>
    </>
  );
}

function MapPoint({ point, index, onSelect }: { point: MapPointState; index: number; onSelect: () => void }) {
  const game = getGame(point.engine)!;
  const pos = MAP_POSITIONS[point.engine];
  return (
    <button
      type="button"
      className={`map__pt map__pt--${point.status}`}
      style={{ left: `${(pos.x / MAP_VIEW.w) * 100}%`, top: `${(pos.y / MAP_VIEW.h) * 100}%` }}
      onClick={onSelect}
      aria-label={`${index}. ${game.title}. ${STATUS_LABEL[point.status]}`}
    >
      <span className="map__disc">
        <svg viewBox="0 0 48 48" className="map__icon" aria-hidden="true">{POINT_ICONS[point.engine]}</svg>
        {point.status === 'locked' && <span className="map__badge"><LockIcon /></span>}
        {point.status === 'completed' && <span className="map__badge map__badge--ok"><CheckIcon /></span>}
      </span>
      <span className="map__label">{game.title}</span>
      {point.status === 'active' && <span className="map__here">Ты здесь</span>}
    </button>
  );
}

function PointDetails({ point }: { point: MapPointState }) {
  const { snapshot } = useGameState();
  const game = getGame(point.engine)!;
  const index = GAME_LIST.findIndex((g) => g.id === point.engine) + 1;
  const noEnergy = snapshot.energy.current < point.energyCost;
  const playable = point.status !== 'locked' && !noEnergy;
  const pct = point.levelsTotal ? (point.levelsDone / point.levelsTotal) * 100 : 0;

  return (
    <div className="sheet__body">
      <span className={`status status--${point.status}`}>{STATUS_LABEL[point.status]}</span>
      <h2 className="sheet__title">{index}. {game.title}</h2>
      <p className="sheet__text">{game.description}</p>
      <div className="progress progress--thin" role="progressbar" aria-valuemin={0} aria-valuemax={point.levelsTotal} aria-valuenow={point.levelsDone} aria-label="Пройдено уровней">
        <div className="progress__bar" style={{ width: `${pct}%` }} />
        <span className="progress__label">Уровней: {point.levelsDone} из {point.levelsTotal}</span>
      </div>
      {point.status === 'locked' && <p className="note">{point.lockedReason ?? 'Пока недоступна.'}</p>}
      {point.status !== 'locked' && noEnergy && <p className="note">Не хватает энергии. Возвращайся, когда она восстановится.</p>}
      {playable ? (
        <Link to={`/play/${point.engine}`} className="btn btn--primary btn--block">
          Играть <span className="btn__cost"><BananaIcon size={20} />−{point.energyCost}</span>
        </Link>
      ) : (
        <button type="button" className="btn btn--primary btn--block" disabled>
          {point.status === 'locked' ? 'Закрыто' : 'Нет энергии'}
        </button>
      )}
      <p className="note note--dim">Запуск игр здесь пока ведёт на тестовую сцену. Правила и награды появятся позже.</p>
    </div>
  );
}
