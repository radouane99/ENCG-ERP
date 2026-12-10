/**
 * <LoadingScreen> — Full-page loading splash with Fès Zellij heritage identity
 * Used by Suspense boundaries during lazy-loaded route transitions.
 */
import { Spinner } from './Spinner'
import { ZelligeFrieze } from '../layout/FassiZelligeMotifs'

export function LoadingScreen() {
  return (
    <div
      className="fixed inset-0 flex flex-col zellige-canvas z-50"
      role="status"
      aria-label="Chargement de l'application ENCG Fès"
    >
      <ZelligeFrieze height={5} />

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex flex-col items-center gap-5 animate-fade-in">
          <div
            className="rounded-xl px-4 py-3 flex items-center justify-center shadow-sm border border-[var(--border)]"
            style={{ backgroundColor: '#ffffff' }}
          >
            <img
              src="/logo-encg.png"
              alt="ENCG Fès — USMBA"
              className="h-12 w-auto object-contain"
            />
          </div>

          <Spinner size="lg" label="Chargement en cours..." />

          <div className="text-center space-y-1">
            <p className="text-sm font-bold text-[var(--foreground)]">
              ENCG Fès — USMBA
            </p>
            <p className="text-xs text-[var(--muted-foreground)]">
              Chargement en cours…
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default LoadingScreen
