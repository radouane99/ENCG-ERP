import React, { useEffect, useState } from 'react'
import { Download, Share, Smartphone, X } from 'lucide-react'
import { isNativeMobileApp } from '@shared/lib/mobileAuth'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const DISMISS_KEY = 'encg_pwa_install_dismissed_at'
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosGuide, setShowIosGuide] = useState(false)
  const [dismissed, setDismissed] = useState(true)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return

    // Never show install prompt inside the already-installed native Android/iOS APK
    if (isNativeMobileApp()) return

    // Never show if already running as installed standalone PWA
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    if (isStandalone) return

    const lastDismissed = Number(localStorage.getItem(DISMISS_KEY) || '0')
    if (lastDismissed && Date.now() - lastDismissed < DISMISS_TTL_MS) {
      return
    }

    const ua = window.navigator.userAgent || ''
    const isIos = /iPhone|iPad|iPod/i.test(ua)
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)

    if (isIos && isSafari) {
      setShowIosGuide(true)
      setDismissed(false)
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setDismissed(false)
    }

    const onAppInstalled = () => {
      setDeferredPrompt(null)
      setShowIosGuide(false)
      setDismissed(true)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setDismissed(true)
  }

  const handleInstallClick = async () => {
    if (!deferredPrompt) return
    setInstalling(true)
    try {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice.outcome === 'accepted') {
        setDismissed(true)
        setDeferredPrompt(null)
      }
    } finally {
      setInstalling(false)
    }
  }

  if (dismissed || (!deferredPrompt && !showIosGuide)) {
    return null
  }

  return (
    <div className="mb-3 rounded-2xl bg-gradient-to-r from-[#0c2340] via-[#13325b] to-[#0c2340] text-white border border-amber-400/40 px-3.5 py-2.5 shadow-md flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-white p-1 shrink-0 flex items-center justify-center shadow-sm">
          <img src="/pwa-192x192.png" alt="ENCG Fès" className="w-full h-full object-contain rounded-lg" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-extrabold flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">Installer l’application ENCG Fès</span>
          </div>
          {showIosGuide && !deferredPrompt ? (
            <p className="text-[11px] text-amber-100/90 leading-snug mt-0.5 flex items-center gap-1 flex-wrap">
              Appuyez sur <Share className="w-3.5 h-3.5 inline text-amber-300" /> <strong>Partager</strong> puis{' '}
              <strong>« Sur l’écran d’accueil »</strong>
            </p>
          ) : (
            <p className="text-[11px] text-slate-200 leading-snug truncate">
              Accès rapide Notes, Emploi, Carte QR &amp; Clubs — plein écran sans navigateur.
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        {deferredPrompt && (
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstallClick()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold shadow-sm transition disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {installing ? 'Installation...' : 'Installer'}
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Fermer la bannière d'installation"
          className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

export default PwaInstallBanner
