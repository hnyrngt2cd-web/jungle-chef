import { useEffect, useState } from 'react';

/** Сколько миллисекунд осталось до момента `target` (обновляется раз в секунду).
 *  Возвращает null, если момент уже прошёл или не задан. */
export function useCountdown(target: number | null | undefined): number | null {
  const [left, setLeft] = useState(() => calc(target));

  useEffect(() => {
    setLeft(calc(target));
    if (target == null) return;
    const id = window.setInterval(() => {
      const next = calc(target);
      setLeft(next);
      if (next == null) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [target]);

  return left;
}

function calc(target: number | null | undefined): number | null {
  if (target == null) return null;
  const ms = target - Date.now();
  return ms > 0 ? ms : null;
}

/** 754000 → «12:34» (минуты:секунды, минуты могут быть больше 59). */
export function formatMmSs(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
