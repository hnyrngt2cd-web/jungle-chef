import { useState, type CSSProperties } from 'react';
import type { DecorationDef, DecorationSlot } from '@/shared/domain/types';
import { Asset } from '@/shared/ui/Asset';

const TREE_SLOT: DecorationSlot = { x: 0.25, y: 0.499, w: 0.34, aspect: 200 / 300, zIndex: 10 };
const GORILLA_SLOT: DecorationSlot = { x: 0.62, y: 0.7175, w: 0.27, aspect: 200 / 240, zIndex: 20 };

function boxStyle(s: DecorationSlot): CSSProperties {
  return {
    left: `${s.x * 100}%`,
    top: `${s.y * 100}%`,
    width: `${s.w * 100}%`,
    aspectRatio: String(s.aspect),
    zIndex: s.zIndex,
  };
}

interface Props {
  decorations: readonly DecorationDef[];
  ownedIds: readonly string[];
  freshIds: readonly string[];
}

/** Сцена комнаты. Каждое украшение — отдельный слой со своим ассетом и слотом.
 *  Украшение отрисовывается только если его id есть в ownedIds (выдаёт сервер). */
export function RoomStage({ decorations, ownedIds, freshIds }: Props) {
  const owned = new Set(ownedIds);
  const fresh = new Set(freshIds);
  const [hop, setHop] = useState(false);

  const onGorilla = () => {
    setHop(true);
    window.setTimeout(() => setHop(false), 600);
  };

  return (
    <div className="room" role="group" aria-label={`Новогодняя комната, украшений: ${owned.size} из ${decorations.length}`}>
      <Asset id="room.base" className="room__base" />
      <div className="room__item" style={boxStyle(TREE_SLOT)}>
        <Asset id="room.tree_empty" alt="Ёлка" />
      </div>
      {decorations
        .filter((d) => owned.has(d.id))
        .map((d) => (
          <div
            key={d.id}
            data-decoration={d.id}
            className={`room__item${fresh.has(d.id) ? ' room__item--fresh' : ''}`}
            style={boxStyle(d.slot)}
          >
            <Asset id={d.assetId} alt={d.title} />
          </div>
        ))}
      <button
        type="button"
        className={`room__item room__gorilla${hop ? ' room__gorilla--hop' : ''}`}
        style={boxStyle(GORILLA_SLOT)}
        onClick={onGorilla}
        aria-label="Горилла Jungle Chef"
      >
        <Asset id="room.gorilla" />
      </button>
    </div>
  );
}
