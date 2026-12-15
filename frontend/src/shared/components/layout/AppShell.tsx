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
import PushNotificationBanner from './PushNotificationBanner'
import PullToRefresh from './PullToRefresh'
import MobileQrScannerModal from './MobileQrScannerModal'
import { cn } from '@shared/lib/utils'
import { ZelligeCornerWatermark } from './FassiZelligeMotifs'

export default function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const mainScrollRef = useRef<HTMLElement | null>(null)
  const location = useLocation()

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
        />
        
        {/* Search Modal */}
        <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

        {/* 1-Click Campus QR Scanner Modal */}
        <MobileQrScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
        
        <main ref={mainScrollRef} data-design-system="encg" className="erp-workspace relative min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8 scroll-smooth">
          <PullToRefresh scrollContainerRef={mainScrollRef} />
          <ZelligeCornerWatermark side="end" />
          <div className={cn("relative z-10 mx-auto animate-fade-in", isFullWidthPage ? "max-w-none w-full px-0" : "max-w-7xl")}>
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
        richColors
        closeButton
        toastOptions={{
          className: 'shadow-xl rounded-xl border border-[var(--border)]',
          style: { fontFamily: 'var(--font-sans)' },
        }}
      />
      
      {/* Global AI Assistant Floating Widget — Gemini-powered with real DB context */}
      <ChatbotWidget />
    </div>
  )
}
