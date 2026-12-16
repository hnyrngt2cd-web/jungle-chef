import { Link } from 'react-router-dom';
import { useGameState } from '@/shared/data/GameStateProvider';
import { formatMmSs, useCountdown } from '@/shared/hooks/useCountdown';
import { BananaIcon, CoinIcon, GiftIcon } from '@/shared/ui/icons';

/** Верхняя панель: монеты, энергия, ежедневный бонус. Значения только отображаются. */
export function Hud() {
  const { snapshot } = useGameState();
  const { coins, energy, daily } = snapshot;
  const left = useCountdown(energy.nextPointAt);
  const full = energy.current >= energy.max;

  return (
    <header className="hud">
      <div className="pill" aria-label={`Монеты: ${coins}`}>
        <CoinIcon size={26} />
        <span className="pill__value">{coins}</span>
      </div>
      <div className="pill pill--energy" aria-label={`Энергия: ${energy.current} из ${energy.max}`}>
        <BananaIcon size={26} />
        <span className="pill__stack">
          <span className="pill__value">{energy.current}/{energy.max}</span>
          <span className="pill__sub">{full || left == null ? 'Полная' : `+1 через ${formatMmSs(left)}`}</span>
        </span>
      </div>
      <Link to="/daily" className="pill pill--icon" aria-label={daily.claimedToday ? 'Ежедневный бонус получен' : 'Забрать ежедневный бонус'}>
        <GiftIcon />
        {!daily.claimedToday && <span className="pill__dot" aria-hidden="true" />}
      </Link>
    </header>
  );
}
