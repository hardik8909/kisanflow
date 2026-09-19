// -----------------------------------------------------------------------------
// App — the route map. Three surfaces share one backend and one realtime stream:
// the public landing/board, the farmer portal (/app/*, gated on a session), and
// the official control room (/official/*). `useRealtimeInvalidation` is mounted
// once here so every screen updates from live backend events.
// -----------------------------------------------------------------------------

import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { FarmerLayout } from './components/layout/FarmerLayout';
import { OfficialLayout } from './components/layout/OfficialLayout';
import { useRealtimeInvalidation } from './lib/hooks';
import { useFarmerSession } from './lib/session';

import Landing from './pages/Landing';
import Register from './pages/Register';
import LiveBoard from './pages/LiveBoard';
import NotFound from './pages/NotFound';
import FarmerDashboard from './pages/farmer/Dashboard';
import FarmerCentres from './pages/farmer/Centres';
import BookSlot from './pages/farmer/BookSlot';
import FarmerStatus from './pages/farmer/Status';
import FarmerProfile from './pages/farmer/Profile';
import OfficialOverview from './pages/official/Overview';
import OfficialCentres from './pages/official/Centres';
import OfficialCentreDetail from './pages/official/CentreDetail';
import OfficialAnalytics from './pages/official/Analytics';

/** Gate the farmer portal: without a session, send them to register first. */
function RequireFarmer({ children }: { children: ReactNode }) {
  const { isSignedIn } = useFarmerSession();
  const location = useLocation();
  if (!isSignedIn) return <Navigate to="/register" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

/** Reset scroll to the top whenever the route changes. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  useRealtimeInvalidation();

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/register" element={<Register />} />
        <Route path="/live/:centreId" element={<LiveBoard />} />

        <Route
          path="/app"
          element={
            <RequireFarmer>
              <FarmerLayout />
            </RequireFarmer>
          }
        >
          <Route index element={<FarmerDashboard />} />
          <Route path="centres" element={<FarmerCentres />} />
          <Route path="book" element={<BookSlot />} />
          <Route path="book/:centreId" element={<BookSlot />} />
          <Route path="status" element={<FarmerStatus />} />
          <Route path="status/:bookingId" element={<FarmerStatus />} />
          <Route path="profile" element={<FarmerProfile />} />
        </Route>

        <Route path="/official" element={<OfficialLayout />}>
          <Route index element={<OfficialOverview />} />
          <Route path="centres" element={<OfficialCentres />} />
          <Route path="centres/:centreId" element={<OfficialCentreDetail />} />
          <Route path="analytics" element={<OfficialAnalytics />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
