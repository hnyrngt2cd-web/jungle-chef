import type { GameEngineId } from '@/games/registry';

/** Положение точек на карте в координатах фона 600×1000. Порядок = порядок прохождения.
 *  Позже позиции смогут приходить из настроек точек (админка). */
export const MAP_VIEW = { w: 600, h: 1000 } as const;

export const MAP_POSITIONS: Record<GameEngineId, { x: number; y: number }> = {
  match3: { x: 150, y: 860 },
  memory: { x: 440, y: 700 },
  catch: { x: 160, y: 530 },
  hidden: { x: 440, y: 360 },
  kitchen: { x: 250, y: 170 },
};

/** Плавная S-образная тропа через точки по порядку. */
export function buildPath(order: readonly GameEngineId[]): string {
  const pts = order.map((e) => MAP_POSITIONS[e]);
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const my = (a.y + b.y) / 2;
    d += ` C${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
  }
  return d;
}
