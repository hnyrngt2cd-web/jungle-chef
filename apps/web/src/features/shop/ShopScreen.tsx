import { useState } from 'react';
import { useGameState } from '@/shared/data/GameStateProvider';
import type { ShopCategoryId, ShopItem } from '@/shared/domain/types';
import { Asset } from '@/shared/ui/Asset';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { CoinIcon } from '@/shared/ui/icons';
import { ScreenHead } from '@/shared/ui/ScreenHead';

type Filter = 'all' | ShopCategoryId;

export default function ShopScreen() {
  const { snapshot } = useGameState();
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const items = snapshot.shopItems.filter((i) => filter === 'all' || i.categoryId === filter);
  const open = snapshot.shopItems.find((i) => i.id === openId) ?? null;
  const tabs: { id: Filter; title: string }[] = [{ id: 'all', title: 'Все' }, ...snapshot.shopCategories];

  return (
    <>
      <ScreenHead title="Магазин призов" hint="Меняй монеты на настоящие призы Jungle Chef." />
      <p className="note note--dim">Демо-ассортимент и цены. Реальные данные появятся после расчёта экономики.</p>
      <div className="tabs" role="tablist" aria-label="Категории">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={filter === t.id} className="tabs__tab" onClick={() => setFilter(t.id)}>
            {t.title}
          </button>
        ))}
      </div>
      <ul className="shop-grid">
        {items.map((item) => (
          <li key={item.id}>
            <ShopCard item={item} coins={snapshot.coins} onOpen={() => setOpenId(item.id)} />
          </li>
        ))}
      </ul>
      <BottomSheet open={!!open} title="Товар" onClose={() => setOpenId(null)}>
        {open && <ShopDetails item={open} coins={snapshot.coins} />}
      </BottomSheet>
    </>
  );
}

function ShopCard({ item, coins, onOpen }: { item: ShopItem; coins: number; onOpen: () => void }) {
  const lack = item.priceCoins - coins;
  return (
    <button type="button" className="shop-card" onClick={onOpen}>
      <Asset id={item.assetId} className="shop-card__img" />
      {item.stockLeft <= 5 && <span className="shop-card__stock">Осталось {item.stockLeft}</span>}
      <span className="shop-card__title">{item.title}</span>
      <span className="shop-card__price"><CoinIcon size={20} />{item.priceCoins}</span>
      <span className={`shop-card__hint${lack > 0 ? '' : ' shop-card__hint--ok'}`}>{lack > 0 ? `Не хватает ${lack}` : 'Хватает монет'}</span>
    </button>
  );
}

function ShopDetails({ item, coins }: { item: ShopItem; coins: number }) {
  const lack = item.priceCoins - coins;
  return (
    <div className="sheet__body">
      <Asset id={item.assetId} className="sheet__img" />
      <h2 className="sheet__title">{item.title}</h2>
      <p className="sheet__text">{item.description}</p>
      <p className="note note--dim">{item.terms}</p>
      <p className="shop-card__price shop-card__price--lg"><CoinIcon size={26} />{item.priceCoins}</p>
      <button type="button" className="btn btn--primary btn--block" disabled>
        {lack > 0 ? `Не хватает ${lack} монет` : 'Обменять'}
      </button>
      <p className="note note--dim">Обмен заработает после подключения сервера: покупку и код заказа выдаёт только он.</p>
    </div>
  );
}
