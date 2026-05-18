import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KartensetsPage from '@/pages/KartensetsPage';
import PokemonKartenPage from '@/pages/PokemonKartenPage';
import SammlungsstatusPage from '@/pages/SammlungsstatusPage';
import PublicFormKartensets from '@/pages/public/PublicForm_Kartensets';
import PublicFormPokemonKarten from '@/pages/public/PublicForm_PokemonKarten';
import PublicFormSammlungsstatus from '@/pages/public/PublicForm_Sammlungsstatus';
// <public:imports>
// </public:imports>
// <custom:imports>
const SammlungsErfassungPage = lazy(() => import('@/pages/intents/SammlungsErfassungPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a0afd396377028ebc5c0896" element={<PublicFormKartensets />} />
              <Route path="public/6a0afd4241d7df82186a38a2" element={<PublicFormPokemonKarten />} />
              <Route path="public/6a0afd437e2223e0d94928d9" element={<PublicFormSammlungsstatus />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="kartensets" element={<KartensetsPage />} />
                <Route path="pokemon-karten" element={<PokemonKartenPage />} />
                <Route path="sammlungsstatus" element={<SammlungsstatusPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/sammlungs-erfassung" element={<Suspense fallback={null}><SammlungsErfassungPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
