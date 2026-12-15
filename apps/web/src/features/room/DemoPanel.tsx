import { env } from '@/shared/config/env';
import { useGameState } from '@/shared/data/GameStateProvider';

/** Демо-панель: имитирует получение наград, чтобы проверить модульность комнаты.
 *  Только для разработки (VITE_DEBUG). В серверной версии не существует. */
export function DemoPanel() {
  const { snapshot, demo } = useGameState();
  if (!env.debug || !demo) return null;
  const owned = new Set(snapshot.ownedDecorationIds);

  return (
    <details className="demo">
      <summary>Демо-режим: выдача украшений</summary>
      <p className="demo__hint">Нажимай, чтобы включать и выключать украшения. Это имитация награды от сервера.</p>
      <div className="demo__chips">
        {snapshot.decorations.map((d) => (
          <button
            key={d.id}
            type="button"
            className="chip"
            aria-pressed={owned.has(d.id)}
            onClick={() => demo.apply(() => demo.toggleDecoration(d.id))}
          >
            <span className="chip__dot" style={{ background: d.accent }} />
            {d.title}
          </button>
        ))}
      </div>
      <div className="demo__actions">
        <button type="button" className="btn btn--secondary" onClick={() => demo.apply(demo.grantAllDecorations)}>Выдать все</button>
        <button type="button" className="btn btn--ghost" onClick={() => demo.apply(demo.reset)}>Сбросить демо</button>
      </div>
    </details>
  );
}
