import { Outlet,useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import Sidebar from './Sidebar'
import Header from './Header'
import { GlobalSearchModal } from './GlobalSearchModal'
import { useEffect, useRef, useState } from 'react'
import ChatbotWidget from '../ui/ChatbotWidget'
import { ErrorBoundary } from '@shared/components/ui/ErrorBoundary'

import MobileBottomNav from './MobileBottomNav'
import PwaInstallBanner from './PwaInstallBanner'
import NetworkStatusBanner from './NetworkStatusBanner'
import SystemBroadcastBanner from './SystemBroadcastBanner'
import TargetedAnnouncementModal from './TargetedAnnouncementModal'
import PushNotificationBanner from './PushNotificationBanner'
import PullToRefresh from './PullToRefresh'
import MobileQrScannerModal from './MobileQrScannerModal'
import MobilePinLock from './MobilePinLock'
import IdleSessionGuard from './IdleSessionGuard'
import RoleQuickHelpModal from './RoleQuickHelpModal'
import MobileUpdateBanner from './MobileUpdateBanner'
import { clearUserPin, hasUserPin } from '@shared/lib/mobilePin'
import { useAndroidBackButton } from '@shared/hooks/useAndroidBackButton'
import { useAuthStore } from '@stores/authStore'
import { toast } from 'sonner'
import { cn } from '@shared/lib/utils'
import { ZelligeCornerWatermark } from './FassiZelligeMotifs'

export default function AppShell() {
  const { user } = useAuthStore()
  const [searchOpen, setSearchOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [pinSetupOpen, setPinSetupOpen] = useState(false)
  const [pinEnabled, setPinEnabled] = useState(() => hasUserPin(user?.id))
  const [pinLocked, setPinLocked] = useState(() => {
    if (!user?.id || !hasUserPin(user.id)) return false
    try {
      return window.sessionStorage.getItem(`encg_pin_locked_v1:${user.id}`) === '1'
    } catch {
      return false
    }
  })
  const mainScrollRef = useRef<HTMLElement | null>(null)
  const location = useLocation()
  useAndroidBackButton()

  useEffect(() => {
    setPinEnabled(hasUserPin(user?.id))
  }, [user?.id])

  const handleLockNow = () => {
    if (!user?.id || !hasUserPin(user.id)) {
      setPinSetupOpen(true)
      return
    }
    try {
      window.sessionStorage.setItem(`encg_pin_locked_v1:${user.id}`, '1')
    } catch {
      // ignore
    }
    setPinLocked(true)
  }

  const handleDisablePin = () => {
    clearUserPin(user?.id)
    setPinEnabled(false)
    setPinLocked(false)
    toast.info('Code PIN rapide désactivé.')
  }

  const isFullWidthPage = location.pathname.startsWith('/admin/grades/pv') || location.pathname.startsWith('/exams/deliberations')

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setSearchOpen(open => !open)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      {/* ── Mobile Sidebar Overlay ── */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <div className={`fixed inset-y-0 start-0 z-50 transform transition-transform duration-300 lg:relative lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full lg:translate-x-0 lg:rtl:translate-x-0'}`}>
        <Sidebar onClose={() => setSidebarOpen(false)} />
      </div>

      {/* ── Main content area ── */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header 
          onOpenCommand={() => setSearchOpen(true)} 
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenQrScanner={() => setScannerOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          pinEnabled={pinEnabled}
          onSetupPin={() => setPinSetupOpen(true)}
          onLockNow={handleLockNow}
          onDisablePin={handleDisablePin}
        />
        
        {/* Search Modal */}
        <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

        {/* 1-Click Campus QR Scanner Modal */}
        <MobileQrScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />

        {/* Role-Aware Quick Help Guide Modal */}
        <RoleQuickHelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />

        {/* Targeted Official Announcement Mandatory Read Receipt Modal */}
        <TargetedAnnouncementModal />

        {/* 4-Digit Mobile PIN Quick Lock */}
        <MobilePinLock
          setupOpen={pinSetupOpen}
          onCloseSetup={() => setPinSetupOpen(false)}
          locked={pinLocked}
          onSetLocked={setPinLocked}
          onPinChanged={() => setPinEnabled(hasUserPin(user?.id))}
        />
        
        <main ref={mainScrollRef} data-design-system="encg" className="erp-workspace relative min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8 scroll-smooth">
          <PullToRefresh scrollContainerRef={mainScrollRef} />
          <ZelligeCornerWatermark side="end" />
          <div className={cn("mx-auto", isFullWidthPage ? "max-w-none w-full px-0" : "max-w-7xl")}>
            <SystemBroadcastBanner />
            <MobileUpdateBanner />
            <NetworkStatusBanner />
            <PushNotificationBanner />
            <PwaInstallBanner />
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>

        {/* Mobile Navigation Bar */}
        <MobileBottomNav
          onOpenSearch={() => setSearchOpen(true)}
          onOpenSidebar={() => setSidebarOpen(true)}
        />
      </div>

      {/* Premium Toast Notifications */}
      <Toaster
        position="top-center"
        visibleToasts={2}
        richColors
        closeButton
        toastOptions={{
          className: 'shadow-xl rounded-xl border border-[var(--border)]',
          style: { fontFamily: 'var(--font-sans)' },
        }}
      />
      
      {/* Global AI Assistant Floating Widget — Gemini-powered with real DB context */}
      <ChatbotWidget />

      {/* Automatic Idle Session Timeout Guard (30 min web / 60 min mobile, 60s warning) */}
      <IdleSessionGuard />
    </div>
  )
}
