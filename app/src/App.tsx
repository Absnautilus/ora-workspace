import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { DemoProvider, useDemo } from './state/demo'
import { ToastProvider } from './ui/Toast'
import { Shell } from './layout/Shell'
import { PersonaPicker } from './features/onboarding/PersonaPicker'
import { Welcome } from './features/onboarding/Welcome'
import { TodayPage } from './features/today/TodayPage'
import { ItemPage } from './features/item/ItemPage'
import { MessagesPage } from './features/messages/MessagesPage'
import { AgendaPage } from './features/agenda/AgendaPage'
import { SpacesPage } from './features/spaces/SpacesPage'
import { SpacePage } from './features/spaces/SpacePage'
import { SearchPage } from './features/search/SearchPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { NotFound } from './features/NotFound'
import { useWorkspace } from './data/queries'

const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, refetchOnWindowFocus: false } } })

function Root() {
  const { personaId } = useDemo()
  const ws = useWorkspace()
  if (!personaId) return <PersonaPicker />
  // Primo accesso: percorso di benvenuto prima del workspace.
  if (ws.data && !ws.data.onboarded[ws.data.me]) return <Welcome />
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
