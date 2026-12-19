import { Suspense,useEffect } from 'react'
import { useAuthStore } from '@stores/authStore'
import LoadingScreen from '@shared/components/ui/LoadingScreen'
import RootRouter from './app/routes/RootRouter'
import { ErrorBoundary } from './shared/components/ui/ErrorBoundary'
import I18nRoot from '@shared/components/i18n/I18nRoot'

export default function App() {
  const { fetchUser, sessionError, isAuthenticated } = useAuthStore()

  useEffect(() => {
    fetchUser()
  }, [fetchUser])

  const isAuthOrPublicRoute = typeof window !== 'undefined' && (
    window.location.pathname === '/login' ||
    window.location.pathname === '/' ||
    window.location.pathname.startsWith('/auth') ||
    window.location.pathname.startsWith('/verifier-certificat') ||
    window.location.pathname.startsWith('/evenement/presence') ||
    window.location.pathname.startsWith('/evenement/accueil') ||
    window.location.pathname.startsWith('/evenements') ||
    window.location.pathname.startsWith('/clubs-encg')
  )

  if (sessionError && !isAuthenticated && !isAuthOrPublicRoute) return <main className="flex min-h-screen items-center justify-center zellige-canvas p-6"><section role="alert" className="max-w-lg rounded-2xl border border-border bg-card p-8 text-foreground shadow-sm"><h1 className="text-xl font-bold">Connexion momentanément indisponible</h1><p className="mt-4 text-sm text-muted-foreground">{sessionError}</p><button className="mt-5 min-h-11 rounded-lg bg-primary px-5 text-primary-foreground font-semibold cursor-pointer" onClick={() => void fetchUser()}>Réessayer</button></section></main>

  return (
    <Suspense fallback={<LoadingScreen />}>
      <ErrorBoundary>
        <I18nRoot>
          <RootRouter />
        </I18nRoot>
      </ErrorBoundary>
    </Suspense>
  )
}
