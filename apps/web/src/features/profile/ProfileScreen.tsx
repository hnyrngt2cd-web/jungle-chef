import { useState } from 'react';
import { env } from '@/shared/config/env';
import { useGameState } from '@/shared/data/GameStateProvider';
import { Asset } from '@/shared/ui/Asset';
import { CoinIcon } from '@/shared/ui/icons';
import { ScreenHead } from '@/shared/ui/ScreenHead';

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
      <span>{label}</span>
      <span className="switch__track"><span className="switch__thumb" /></span>
    </button>
  );
}

export default function ProfileScreen() {
  const { snapshot } = useGameState();
  const { player, coins, stats, daily, decorations, ownedDecorationIds } = snapshot;
  const owned = new Set(ownedDecorationIds);
  // Настройки пока хранятся только в памяти страницы; сохранение на сервере появится позже.
  const [sound, setSound] = useState(true);
  const [music, setMusic] = useState(true);

  return (
    <>
      <ScreenHead title="Профиль" />
      <section className="panel profile-head">
        <div className="avatar"><Asset id="room.gorilla" /></div>
        <div>
          <p className="profile-head__name">Игрок {player.publicId}</p>
          <p className="note note--dim">Демо-аккаунт</p>
        </div>
      </section>

      <ul className="stats">
        <li className="stat"><span className="stat__v"><CoinIcon size={22} />{coins}</span><span className="stat__l">Монеты</span></li>
        <li className="stat"><span className="stat__v">{ownedDecorationIds.length}/{decorations.length}</span><span className="stat__l">Украшения</span></li>
        <li className="stat"><span className="stat__v">{stats.levelsCompleted}</span><span className="stat__l">Уровни пройдены</span></li>
        <li className="stat"><span className="stat__v">{daily.currentDay}</span><span className="stat__l">Дней подряд</span></li>
      </ul>

      <section className="panel">
        <h2 className="panel__title">Коллекция украшений</h2>
        <ul className="collection">
          {decorations.map((d) => (
            <li key={d.id} className={`collection__row${owned.has(d.id) ? ' collection__row--got' : ''}`}>
              <span className="collection__dot" style={{ background: owned.has(d.id) ? d.accent : undefined }} aria-hidden="true" />
              <span className="collection__text">
                <span className="collection__title">{owned.has(d.id) ? d.title : 'Пока не найдено'}</span>
                <span className="collection__desc">{owned.has(d.id) ? d.description : 'Проходи уровни, чтобы получить'}</span>
              </span>
              <span className="collection__state">{owned.has(d.id) ? 'Есть' : 'Нет'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2 className="panel__title">Заказы</h2>
        <p className="note note--dim">{stats.ordersCount === 0 ? 'Пока нет заказов. Призы можно будет получить в магазине.' : `Заказов: ${stats.ordersCount}`}</p>
      </section>

      <section className="panel">
        <h2 className="panel__title">Настройки</h2>
        <Switch label="Звуки" checked={sound} onChange={setSound} />
        <Switch label="Музыка" checked={music} onChange={setMusic} />
      </section>

      <section className="panel">
        <h2 className="panel__title">Код доступа</h2>
        <p className="note note--dim">Код для входа с другого устройства появится на этапе авторизации.</p>
        <button type="button" className="btn btn--secondary btn--block" disabled>Показать код</button>
      </section>

      {env.debug && (
        <section className="panel">
          <h2 className="panel__title">Сведения о сборке</h2>
          <dl className="kv">
            <dt>Версия</dt><dd>{env.version}</dd>
            <dt>Режим</dt><dd>{env.mode}</dd>
            <dt>Источник данных</dt><dd>{env.dataSource}</dd>
            <dt>Путь API</dt><dd>{env.apiBaseUrl}</dd>
          </dl>
        </section>
      )}
    </>
  );
}
