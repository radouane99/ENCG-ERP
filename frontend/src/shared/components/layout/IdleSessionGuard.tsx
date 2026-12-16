import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, LogOut, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@stores/authStore'
import { isNativeMobileApp } from '@shared/lib/mobileAuth'
import { ZelligeFrieze } from './FassiZelligeMotifs'

const LAST_ACTIVITY_KEY = 'encg_last_activity_ts_v1'
const WARNING_SECONDS = 60
// 30 minutes on shared/campus web browsers; 60 minutes on personal mobile APK
const IDLE_LIMIT_MS = isNativeMobileApp() ? 60 * 60 * 1000 : 30 * 60 * 1000

/**
 * Automatic Idle Session Guard (CNDP 09-08 & Shared Campus Workstation Protection).
 * Monitors real user interaction across tabs, shows a 60-second countdown modal before
 * revoking the session via logout(), and immediately enforces expiry on laptop wake-up.
 */
export default function IdleSessionGuard() {
  const { isAuthenticated, logout } = useAuthStore()
  const navigate = useNavigate()
  const [warningOpen, setWarningOpen] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(WARNING_SECONDS)
  const lastActivityRef = useRef<number>(Date.now())
  const lastWriteRef = useRef<number>(0)
  const loggingOutRef = useRef<boolean>(false)

  const recordActivity = useCallback(() => {
    const now = Date.now()
    lastActivityRef.current = now
    if (now - lastWriteRef.current > 2000) {
      lastWriteRef.current = now
      try {
        window.localStorage.setItem(LAST_ACTIVITY_KEY, String(now))
      } catch {
        // ignore storage quota errors
      }
    }
  }, [])

  const performIdleLogout = useCallback(async () => {
    if (loggingOutRef.current) return
    loggingOutRef.current = true
    setWarningOpen(false)
    try {
      await logout()
    } catch {
      useAuthStore.getState().clearSession()
    } finally {
      toast.info('Session fermée automatiquement après inactivité (sécurité ENCG Fès).')
      navigate('/login?reason=idle', { replace: true })
      loggingOutRef.current = false
    }
  }, [logout, navigate])

  const handleStayConnected = useCallback(() => {
    recordActivity()
    setWarningOpen(false)
    setSecondsLeft(WARNING_SECONDS)
  }, [recordActivity])

  useEffect(() => {
    if (!isAuthenticated) {
      setWarningOpen(false)
      return
    }

    recordActivity()

    const onActivity = () => {
      if (!warningOpen) {
        recordActivity()
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === LAST_ACTIVITY_KEY && e.newValue) {
        const parsed = Number(e.newValue)
        if (Number.isFinite(parsed) && parsed > lastActivityRef.current) {
          lastActivityRef.current = parsed
          if (warningOpen) {
            setWarningOpen(false)
            setSecondsLeft(WARNING_SECONDS)
          }
        }
      }
    }

    const checkIdle = () => {
      const elapsed = Date.now() - lastActivityRef.current
      const remainingMs = IDLE_LIMIT_MS - elapsed

      if (remainingMs <= 0) {
        void performIdleLogout()
        return
      }

      if (remainingMs <= WARNING_SECONDS * 1000) {
        setWarningOpen(true)
        setSecondsLeft(Math.max(1, Math.ceil(remainingMs / 1000)))
      } else if (warningOpen) {
        setWarningOpen(false)
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkIdle()
      }
    }

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'click',
    ]

    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true })
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisibility)

    const timer = window.setInterval(checkIdle, 1000)

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, onActivity)
      }
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(timer)
    }
  }, [isAuthenticated, warningOpen, recordActivity, performIdleLogout])

  if (!isAuthenticated || !warningOpen) return null

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / WARNING_SECONDS) * 100))

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="idle-session-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-card border border-[#DFA642]/40 shadow-2xl">
        <ZelligeFrieze height={4} />
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0B1F3F] text-[#DFA642] flex items-center justify-center shrink-0 border border-[#DFA642]/30">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 id="idle-session-title" className="text-base font-black text-foreground">
                Expiration de session imminente
              </h2>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Par mesure de sécurité (CNDP 09-08), votre session sera fermée automatiquement suite à une période d’inactivité.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-muted/60 border border-border p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Clock className="w-3.5 h-3.5 text-[#DFA642]" />
                Déconnexion automatique dans
              </span>
              <span className="text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                {secondsLeft}s
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-border overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#DFA642] to-rose-500 transition-all duration-1000 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => void performIdleLogout()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-background hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Se déconnecter
            </button>
            <button
              type="button"
              onClick={handleStayConnected}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0B1F3F] hover:bg-[#133463] text-[#DFA642] border border-[#DFA642]/40 text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              Rester connecté
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
