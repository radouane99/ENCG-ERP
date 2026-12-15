import React, { useEffect, useState } from 'react'
import { RefreshCw, WifiOff } from 'lucide-react'
import { toast } from 'sonner'

export const NetworkStatusBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    const handleOffline = () => {
      setIsOnline(false)
    }
    const handleOnline = () => {
      setIsOnline(true)
      toast.success('Connexion internet rétablie ✓')
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  if (isOnline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-3.5 py-2 text-amber-950 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2 shadow-sm"
    >
      <div className="flex items-center gap-2 text-xs font-bold">
        <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
        <span>Mode hors-ligne — Vos données en cache (Carte QR, Emploi) restent consultables.</span>
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 text-amber-950 text-[11px] font-extrabold transition"
      >
        <RefreshCw className="w-3 h-3" /> Actualiser
      </button>
    </div>
  )
}

export default NetworkStatusBanner
