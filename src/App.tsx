import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage';

/**
 * The room (three.js, R3F, room UI) lives in its own lazy chunk. The landing page
 * never imports any 3D dependency; /room is fetched only when its route is visited.
 */
const DormPage = lazy(() => import('./features/room/components/DormPage'));

function RoomLoading() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      <span className="route-loading__lamp" aria-hidden="true">
        <i />
      </span>
      <strong>留灯 · 四号房</strong>
      <p>正在把房间的灯打开…</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RoomLoading />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/room" element={<DormPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
