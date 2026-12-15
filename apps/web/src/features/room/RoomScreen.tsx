import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGameState } from '@/shared/data/GameStateProvider';
import { CoinIcon } from '@/shared/ui/icons';
import { ScreenHead } from '@/shared/ui/ScreenHead';
import { DemoPanel } from './DemoPanel';
import { RoomStage } from './RoomStage';

// Бонус предлагается один раз за открытие приложения (определять «новый день» будет сервер).
let dailyPrompted = false;

export default function RoomScreen() {
  const { snapshot, freshDecorationIds } = useGameState();
  const navigate = useNavigate();
  const { daily, decorations, ownedDecorationIds } = snapshot;

  useEffect(() => {
    if (!dailyPrompted && !daily.claimedToday) {
      dailyPrompted = true;
      navigate('/daily');
    }
  }, [daily.claimedToday, navigate]);

  const total = decorations.length;
  const got = ownedDecorationIds.length;
  const reward = daily.rewards[daily.currentDay - 1] ?? 0;

  return (
    <>
      <ScreenHead
        title="Верни праздник в комнату"
        hint={got === 0 ? 'Все украшения пропали. Проходи игры и возвращай их на место.' : 'Комната оживает. Так держать!'}
      />
      <RoomStage decorations={decorations} ownedIds={ownedDecorationIds} freshIds={freshDecorationIds} />
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={got} aria-label="Украшения возвращены">
        <div className="progress__bar" style={{ width: `${total ? (got / total) * 100 : 0}%` }} />
        <span className="progress__label">Украшений: {got} из {total}</span>
      </div>
      {!daily.claimedToday && (
        <Link to="/daily" className="banner">
          <CoinIcon size={32} />
          <span className="banner__text">
            <strong>Ежедневный бонус</strong>
            <span>День {daily.currentDay}: +{reward} монет</span>
          </span>
          <span className="banner__go" aria-hidden="true">→</span>
        </Link>
      )}
      <Link to="/map" className="btn btn--primary btn--block">Открыть карту игр</Link>
      <DemoPanel />
    </>
  );
}
