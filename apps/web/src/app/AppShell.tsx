import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Hud } from '@/features/hud/Hud';
import { GiftIcon, HomeIcon, MapIcon, UserIcon } from '@/shared/ui/icons';

const TABS = [
  { to: '/', label: 'Комната', icon: <HomeIcon />, end: true },
  { to: '/map', label: 'Карта', icon: <MapIcon />, end: false },
  { to: '/shop', label: 'Магазин', icon: <GiftIcon />, end: false },
  { to: '/profile', label: 'Профиль', icon: <UserIcon />, end: false },
];

/** Каркас с нижней навигацией. Игровой экран рисуется вне него (полный экран). */
export function AppShell() {
  const { pathname } = useLocation();
  // Новый экран всегда открывается с начала страницы.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="shell">
      <Hud />
      <main className="shell__main">
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="Основная навигация">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className="tabbar__link">
            {t.icon}
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
