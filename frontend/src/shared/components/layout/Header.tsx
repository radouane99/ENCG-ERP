import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate,useLocation } from 'react-router-dom'
import { useAuthStore } from '@stores/authStore'
import {
Search,LogOut,User,Menu,ChevronDown,
Compass,Settings,Command,ScanLine,Lock,Unlock,HelpCircle
} from 'lucide-react'
import { cn } from '@shared/lib/utils'
import { ThemeToggle } from './ThemeToggle'
import { LanguageSwitcher } from './LanguageSwitcher'
import { NotificationBell } from './NotificationBell'
import { ExportsDrawerButton } from './ExportsDrawerButton'
import { InstallPWAPrompt } from './InstallPWAPrompt'
import RoleContextSwitcher from './RoleContextSwitcher'
import { ZelligeFrieze } from './FassiZelligeMotifs'
import { ADMIN_ROLES, userCanAccessRoles } from '@shared/lib/routeAccess'

interface HeaderProps {
  onOpenCommand?: () => void;
  onOpenSidebar?: () => void;
  onOpenQrScanner?: () => void;
  onOpenHelp?: () => void;
  pinEnabled?: boolean;
  onSetupPin?: () => void;
  onLockNow?: () => void;
  onDisablePin?: () => void;
}

export default function Header({
  onOpenCommand,
  onOpenSidebar,
  onOpenQrScanner,
  onOpenHelp,
  pinEnabled = false,
  onSetupPin,
  onLockNow,
  onDisablePin,
}: HeaderProps) {
  const { t } = useTranslation(['common', 'pages'])
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [showUserMenu, setShowUserMenu] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const pageTitle = t(`pages:routes.${location.pathname.replace(/\/+$/, '') || '/'}`, { defaultValue: '' })

  return (
    <header className="border-b border-border bg-card/95 backdrop-blur-md flex flex-col shrink-0 sticky top-0 z-40 pt-[env(safe-area-inset-top)] transition-colors duration-300 shadow-xs">
      <ZelligeFrieze height={3} />
      <div className="h-14 sm:h-[61px] flex items-center px-2.5 sm:px-4 md:px-6 justify-between gap-1.5 md:gap-4 w-full">
      
      {/* Left side: Hamburger + Breadcrumb/Page Title + Search */}
      <div className="flex items-center gap-2 sm:gap-3 md:gap-4 flex-1 min-w-0">
        {/* Mobile Hamburger Menu Toggle */}
        <button 
          onClick={onOpenSidebar}
          className="lg:hidden p-2 -ms-1 rounded-xl text-muted-foreground hover:bg-muted transition-all active:scale-95 cursor-pointer shrink-0"
          aria-label={t('navigation.open_menu')}
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Current Active Page Title (Visible on extra-large screens) */}
        {pageTitle && (
          <div className="hidden 2xl:flex items-center gap-2 text-xs font-semibold text-foreground bg-muted/70 px-3 py-1.5 rounded-lg border border-border shrink-0">
            <span className="w-1.5 h-1.5 rotate-45 bg-[#C88A1B]" aria-hidden="true" />
            <span>{pageTitle}</span>
          </div>
        )}

        {/* Mobile Search Icon Button */}
        <button
          onClick={onOpenCommand}
          className="sm:hidden p-2 rounded-xl text-muted-foreground hover:bg-muted transition-all cursor-pointer shrink-0"
          aria-label={t('navigation.search')}
        >
          <Search className="w-5 h-5" />
        </button>

        {/* Command Search Bar Trigger (Visible on sm+ screens) */}
        <div className="hidden sm:block flex-1 max-w-xs md:max-w-sm lg:max-w-md min-w-0">
          <div className="relative group">
            <button
              onClick={onOpenCommand}
              className={cn(
                'w-full flex items-center justify-between ps-9 pe-3 py-2 text-xs sm:text-sm rounded-xl',
                "bg-muted/80 border border-border text-muted-foreground",
                "hover:bg-card hover:border-primary/40 hover:shadow-md",
                'transition-all duration-200 text-start cursor-pointer group'
              )}
            >
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
              <span className="truncate min-w-0">
                {t('search', { defaultValue: 'Search...' })}
              </span>
              <kbd className="hidden xl:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-bold uppercase bg-card rounded-lg border border-border text-muted-foreground shadow-xs ms-2 shrink-0">
                <Command className="w-3 h-3" />
                <span>K</span>
              </kbd>
            </button>
          </div>
        </div>
      </div>

      {/* Right side: AI Assistant Shortcut + Utilities + Notifications + User Menu */}
      <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 shrink-0">
        
        {/* Quick Command / Assistant Trigger */}
        <button
          onClick={onOpenCommand}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 lg:px-3 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/15 text-xs font-semibold transition-colors cursor-pointer shrink-0"
          aria-label={t('navigation.open_assistant')}
          title={t('navigation.open_assistant')}
        >
          <Compass className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="hidden lg:inline">{t('navigation.assistant')}</span>
        </button>

        {/* PWA Prompt */}
        <div className="hidden xl:block">
          <InstallPWAPrompt />
        </div>
        
        {/* Utilities */}
        {onOpenQrScanner && (
          <button
            type="button"
            onClick={onOpenQrScanner}
            className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-xl text-[#0c2340] dark:text-amber-300 bg-[#0c2340]/5 dark:bg-amber-400/10 hover:bg-[#0c2340]/10 dark:hover:bg-amber-400/20 border border-[#0c2340]/15 dark:border-amber-400/20 transition-all active:scale-95 cursor-pointer shrink-0"
            aria-label="Scanner QR Campus"
            title="Scanner QR Campus (Cartes, Présence, Certificats)"
          >
            <ScanLine className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline text-xs font-bold">Scan QR</span>
          </button>
        )}
        {onOpenHelp && (
          <button
            type="button"
            onClick={onOpenHelp}
            className="inline-flex items-center justify-center p-2 rounded-xl text-muted-foreground hover:text-[#0c2340] dark:hover:text-amber-300 hover:bg-muted transition-colors cursor-pointer shrink-0"
            aria-label="Guide Rapide"
            title="Guide Rapide (3 étapes selon votre rôle)"
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
          </button>
        )}
        <RoleContextSwitcher />
        <LanguageSwitcher />
        <ThemeToggle />
        <ExportsDrawerButton />
        <NotificationBell />

        {/* User Profile Dropdown Menu */}
        <div className="relative ms-0.5 md:ms-1">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            aria-label={t('navigation.account')}
            aria-expanded={showUserMenu}
            className="flex items-center gap-2 p-1 pe-1.5 lg:px-2.5 lg:py-1.5 rounded-full lg:rounded-lg bg-muted/70 hover:bg-muted border border-border transition-colors cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-full overflow-hidden bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold shadow-inner shrink-0">
              {user?.avatar_path ? (
                <img 
                  src={`${(import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '')}/storage/${user.avatar_path}`} 
                  alt="Avatar" 
                  className="w-full h-full object-cover" 
                />
              ) : (
                user?.name?.charAt(0).toUpperCase()
              )}
            </div>
            
            <div className="hidden lg:flex flex-col text-start min-w-0">
              <span className="text-xs font-bold text-foreground max-w-[90px] xl:max-w-[130px] truncate leading-tight group-hover:text-primary dark:group-hover:text-indigo-400 transition-colors">
                {user?.name}
              </span>
              <span className="text-[10px] text-primary dark:text-indigo-400 font-bold uppercase tracking-wider truncate max-w-[90px] xl:max-w-[130px]">
                {t(`roles.${user?.roles?.[0] ?? 'user'}`, { defaultValue: t('roles.user') })}
              </span>
            </div>

            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform duration-200 hidden lg:block shrink-0" />
          </button>

          {/* User Menu Overlay Dropdown */}
          {showUserMenu && (
            <>
              {/* Backdrop */}
              <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
              
              <div className="absolute end-0 top-[calc(100%+0.5rem)] w-64 bg-card border border-border rounded-xl shadow-md z-50 motion-safe:animate-scale-in origin-top-right overflow-hidden">
                <ZelligeFrieze height={3} />
                {/* User Header Info */}
                <div className="px-4 py-3 bg-muted/40 border-b border-border">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    <p className="text-xs font-bold text-foreground truncate">{user?.name}</p>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate">{user?.email}</p>
                  {user?.institution_name && (
                    <p className="text-[10px] text-primary dark:text-indigo-400 font-semibold mt-1 truncate">
                      {user.institution_name}
                    </p>
                  )}
                </div>

                {/* Dropdown Items */}
                <div className="py-1.5 px-1 space-y-0.5">
                  <button
                    onClick={() => { navigate('/profile'); setShowUserMenu(false) }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-foreground hover:bg-primary/5 dark:hover:bg-indigo-950/40 hover:text-primary dark:hover:text-indigo-400 rounded-xl transition-colors text-start cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                    {t('profile') || 'Mon Profil'}
                  </button>

                  {userCanAccessRoles(user?.roles, ADMIN_ROLES) && (
                    <button
                      onClick={() => { navigate('/admin/settings'); setShowUserMenu(false) }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-foreground hover:bg-primary/5 dark:hover:bg-indigo-950/40 hover:text-primary dark:hover:text-indigo-400 rounded-xl transition-colors text-start cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                      {t('settings', { defaultValue: 'Settings' })}
                    </button>
                  )}

                  {/* 4-Digit Mobile PIN Quick Lock */}
                  {pinEnabled ? (
                    <>
                      <button
                        type="button"
                        onClick={() => { setShowUserMenu(false); onLockNow?.() }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[#0c2340] dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-xl transition-colors text-start cursor-pointer"
                      >
                        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        Verrouiller maintenant (PIN)
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowUserMenu(false); onDisablePin?.() }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-muted rounded-xl transition-colors text-start cursor-pointer"
                      >
                        <Unlock className="w-4 h-4 text-slate-400" />
                        Désactiver le Code PIN
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setShowUserMenu(false); onSetupPin?.() }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-foreground hover:bg-primary/5 dark:hover:bg-indigo-950/40 hover:text-primary dark:hover:text-indigo-400 rounded-xl transition-colors text-start cursor-pointer"
                    >
                      <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                      Activer Code PIN (4 chiffres)
                    </button>
                  )}
                </div>

                <div className="border-t border-border my-1 mx-2" />

                <div className="px-1 pb-1">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors text-start cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    {t('logout') || 'Déconnexion'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      </div>
    </header>
  )
}
