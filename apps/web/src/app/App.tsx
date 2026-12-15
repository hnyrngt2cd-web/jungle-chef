import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import RoomScreen from '@/features/room/RoomScreen';
import MapScreen from '@/features/map/MapScreen';
import DailyScreen from '@/features/daily/DailyScreen';
import ShopScreen from '@/features/shop/ShopScreen';
import ProfileScreen from '@/features/profile/ProfileScreen';
import { GameStateProvider } from '@/shared/data/GameStateProvider';
import { AppShell } from './AppShell';
import NotFound from './NotFound';

// Экран игры грузится лениво: Phaser не попадает в первую загрузку.
const PlayScreen = lazy(() => import('@/features/play/PlayScreen'));

export function App() {
  return (
    <GameStateProvider>
    <BrowserRouter>
      <Suspense fallback={<div className="shell__main">Загрузка…</div>}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<RoomScreen />} />
            <Route path="map" element={<MapScreen />} />
            <Route path="daily" element={<DailyScreen />} />
            <Route path="shop" element={<ShopScreen />} />
            <Route path="profile" element={<ProfileScreen />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="play/:gameId" element={<PlayScreen />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
    </GameStateProvider>
  );
}
