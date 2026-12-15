import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGameState } from '@/shared/data/GameStateProvider';
import { Asset } from '@/shared/ui/Asset';
import { Button } from '@/shared/ui/Button';
import { CheckIcon, CoinIcon } from '@/shared/ui/icons';
import { ScreenHead } from '@/shared/ui/ScreenHead';

export default function DailyScreen() {
  const { snapshot, claimDaily } = useGameState();
  const { rewards, currentDay, claimedToday } = snapshot.daily;
  const [busy, setBusy] = useState(false);
  const [gain, setGain] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const todayReward = rewards[currentDay - 1] ?? 0;

  const onClaim = async () => {
    setBusy(true);
    setFailed(false);
    const r = await claimDaily();
    setBusy(false);
    if (r == null) setFailed(true);
    else setGain(r);
  };

  return (
    <>
      <ScreenHead title="Ежедневный бонус" hint="Заходи каждый день: награда растёт, а серия не прерывается." />
      <div className="daily-hero" aria-hidden="true">
        <Asset id="room.gorilla" className="daily-hero__gorilla" />
        <Asset id="shop.gift" className="daily-hero__gift" />
        {gain != null && <span className="daily-hero__gain"><CoinIcon size={28} />+{gain}</span>}
      </div>
      <p className="daily-streak">Серия: день {currentDay} из {rewards.length}</p>
      <ol className="daily-grid">
        {rewards.map((amount, i) => {
          const day = i + 1;
          const state = day < currentDay || (day === currentDay && claimedToday) ? 'done' : day === currentDay ? 'today' : 'future';
          return (
            <li key={day} className={`daily-day daily-day--${state}${day === rewards.length ? ' daily-day--big' : ''}`} aria-current={state === 'today' ? 'step' : undefined}>
              <span className="daily-day__n">День {day}</span>
              <span className="daily-day__coin">{state === 'done' ? <span className="daily-day__check"><CheckIcon /></span> : <CoinIcon size={30} />}</span>
              <span className="daily-day__amount">+{amount}</span>
            </li>
          );
        })}
      </ol>
      {claimedToday ? (
        <Button disabled>Бонус получен</Button>
      ) : (
        <Button onClick={onClaim} disabled={busy}>{busy ? 'Получаем…' : `Забрать +${todayReward} монет`}</Button>
      )}
      {claimedToday && <p className="note note--dim daily-next">Следующий бонус будет доступен завтра.</p>}
      {failed && <p className="note note--error" role="alert">Не удалось получить бонус. Попробуй ещё раз.</p>}
      <Link to="/" className="btn btn--ghost btn--block">{claimedToday ? 'В комнату' : 'Позже'}</Link>
    </>
  );
}
