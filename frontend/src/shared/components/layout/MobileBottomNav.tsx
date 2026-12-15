import { NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  ClipboardCheck,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  QrCode,
  Stamp,
  Users,
  Wallet,
} from 'lucide-react'
import { cn } from '@shared/lib/utils'
import { useAuthStore } from '@stores/authStore'
import { ZelligeFrieze } from './FassiZelligeMotifs'

interface MobileBottomNavProps {
  onOpenSearch?: () => void
  onOpenSidebar?: () => void
}

interface NavItem {
  label: string
  rawLabel?: string
  path: string
  icon: typeof LayoutDashboard
}

export default function MobileBottomNav({ onOpenSidebar }: MobileBottomNavProps) {
  const { t } = useTranslation('common')
  const location = useLocation()
  const hasAnyRole = useAuthStore((s) => s.hasAnyRole)

  const isStudent = hasAnyRole(['student'])
  const isProfessor = hasAnyRole(['professor', 'vacataire'])
  const isClubComm = hasAnyRole(['communication-clubs']) && !hasAnyRole(['admin', 'super-admin', 'super_admin', 'institution-admin', 'director'])
  const isHr = hasAnyRole(['rh', 'hr', 'hr-manager', 'hr_manager']) && !hasAnyRole(['admin', 'super-admin', 'super_admin', 'institution-admin', 'director'])
  const isStaff = hasAnyRole(['admin', 'super-admin', 'super_admin', 'institution-admin', 'scolarite', 'scolarité', 'director'])

  const navItems: NavItem[] = isStudent
    ? [
        { label: 'home', rawLabel: 'Accueil', path: '/dashboard', icon: LayoutDashboard },
        { label: 'schedule', rawLabel: 'Emploi', path: '/student/schedule', icon: Calendar },
        { label: 'grades', rawLabel: 'Notes', path: '/student/grades', icon: BookOpen },
        { label: 'card', rawLabel: 'Carte QR', path: '/student/card', icon: QrCode },
      ]
    : isClubComm
      ? [
          { label: 'home', rawLabel: 'Hub Clubs', path: '/dashboard', icon: Award },
          { label: 'rooms', rawLabel: 'Salles', path: '/admin/clubs-room-requests', icon: Building2 },
          { label: 'budgets', rawLabel: 'Budgets', path: '/admin/club-finance', icon: Wallet },
        ]
      : isHr
        ? [
            { label: 'home', rawLabel: 'Accueil', path: '/dashboard', icon: LayoutDashboard },
            { label: 'profs', rawLabel: 'Profs', path: '/professors', icon: Users },
            { label: 'vacataires', rawLabel: 'Vacataires', path: '/vacataires', icon: Briefcase },
            { label: 'cards', rawLabel: 'Cartes Pro', path: '/admin/staff-cards', icon: CreditCard },
          ]
        : isProfessor
          ? [
              { label: 'home', rawLabel: 'Accueil', path: '/dashboard', icon: LayoutDashboard },
              { label: 'attendance', rawLabel: 'Présence', path: '/attendance/manage', icon: ClipboardCheck },
              { label: 'grades', rawLabel: 'Notes', path: '/professor/grades', icon: BookOpen },
              { label: 'schedule', rawLabel: 'Emploi', path: '/professor/schedules', icon: Calendar },
            ]
          : isStaff
            ? [
                { label: 'home', rawLabel: 'Accueil', path: '/dashboard', icon: LayoutDashboard },
                { label: 'admissions', rawLabel: 'TAFEM', path: '/admin/tafem', icon: FileSpreadsheet },
                { label: 'desk', rawLabel: 'Guichet', path: '/admin/guichet', icon: Stamp },
                { label: 'clubs', rawLabel: 'Clubs', path: '/admin/clubs-communication', icon: Award },
              ]
            : [
                { label: 'home', rawLabel: 'Accueil', path: '/dashboard', icon: LayoutDashboard },
              ]

  return (
    <nav
      aria-label={t('navigation.mobile')}
      className="fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border lg:hidden shadow-lg transition-colors"
    >
      <ZelligeFrieze height={3} />
      <div className="px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive =
            item.path === '/dashboard'
              ? location.pathname === '/dashboard'
              : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)

          const text = item.rawLabel || t(`navigation.${item.label}`)

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={cn(
                'flex flex-col items-center justify-center min-w-0 flex-1 py-1 px-1 sm:px-3 rounded-xl text-[10px] font-semibold transition-all touch-target select-none min-h-11',
                isActive
                  ? 'text-[#0c2340] dark:text-amber-300 bg-[#0c2340]/10 dark:bg-amber-400/15 scale-105 font-bold'
                  : 'text-muted-foreground hover:text-foreground dark:hover:text-slate-200'
              )}
            >
              <Icon className={cn('w-5 h-5 mb-0.5 transition-transform', isActive && 'scale-110')} />
              <span className="truncate max-w-full">{text}</span>
            </NavLink>
          )
        })}

        <button
          type="button"
          onClick={onOpenSidebar}
          className="flex flex-col items-center justify-center min-w-0 flex-1 py-1 px-1 sm:px-3 rounded-xl text-[10px] font-semibold text-muted-foreground hover:text-foreground dark:hover:text-slate-200 touch-target select-none min-h-11"
          aria-label="Ouvrir le menu complet"
        >
          <Menu className="w-5 h-5 mb-0.5 text-[#0c2340] dark:text-amber-300" />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  )
}
