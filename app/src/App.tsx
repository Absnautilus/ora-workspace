import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { DemoProvider, useDemo } from './state/demo'
import { ToastProvider } from './ui/Toast'
import { Shell } from './layout/Shell'
const PersonaPicker = lazy(() => import('./features/onboarding/PersonaPicker').then((m) => ({ default: m.PersonaPicker })))
const Welcome = lazy(() => import('./features/onboarding/Welcome').then((m) => ({ default: m.Welcome })))
import { TodayPage } from './features/today/TodayPage'
const ItemPage = lazy(() => import('./features/item/ItemPage').then((m) => ({ default: m.ItemPage })))
const MessagesPage = lazy(() => import('./features/messages/MessagesPage').then((m) => ({ default: m.MessagesPage })))
const AgendaPage = lazy(() => import('./features/agenda/AgendaPage').then((m) => ({ default: m.AgendaPage })))
const SpacesPage = lazy(() => import('./features/spaces/SpacesPage').then((m) => ({ default: m.SpacesPage })))
const SpacePage = lazy(() => import('./features/spaces/SpacePage').then((m) => ({ default: m.SpacePage })))
const SearchPage = lazy(() => import('./features/search/SearchPage').then((m) => ({ default: m.SearchPage })))
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
import { NotFound } from './features/NotFound'
import { useWorkspace } from './data/queries'

const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false } } })

function Root() {
  const { personaId } = useDemo()
  const ws = useWorkspace()
  // Oggi resta nel pacchetto iniziale: è la prima schermata per tutti.
  if (!personaId) return <Suspense fallback={null}><PersonaPicker /></Suspense>
  // Primo accesso: percorso di benvenuto prima del workspace.
  if (ws.data && !ws.data.onboarded[ws.data.me]) return <Suspense fallback={null}><Welcome /></Suspense>
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<TodayPage />} />
        <Route path="messaggi" element={<MessagesPage />} />
        <Route path="messaggi/:threadId" element={<MessagesPage />} />
        <Route path="agenda" element={<AgendaPage />} />
        <Route path="spazi" element={<SpacesPage />} />
        <Route path="spazi/:spaceId" element={<SpacePage />} />
        <Route path="spazi/:spaceId/:tab" element={<SpacePage />} />
        <Route path="c/:itemId" element={<ItemPage />} />
        <Route path="cerca" element={<SearchPage />} />
        <Route path="impostazioni" element={<SettingsPage />} />
        <Route path="inbox" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <DemoProvider>
          <ToastProvider>
            <Root />
          </ToastProvider>
        </DemoProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
