import { NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Award,
  BookMarked,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  QrCode,
  Stamp,
  Users,
  Wallet,
} from 'lucide-react'
import { cn } from '@shared/lib/utils'
import { useAuthStore } from '@stores/authStore'
import { ZelligeFrieze } from './FassiZelligeMotifs'
import { useMobileKeyboardOpen } from '@shared/hooks/useMobileKeyboardOpen'

interface MobileBottomNavProps {
  onOpenSearch?: () => void
  onOpenSidebar?: () => void
}

interface NavItem {
  label: string
  path: string
  icon: typeof LayoutDashboard
  featured?: boolean
}

export default function MobileBottomNav({ onOpenSidebar }: MobileBottomNavProps) {
  const { t } = useTranslation('common')
  const location = useLocation()
  const hasAnyRole = useAuthStore((s) => s.hasAnyRole)
  const keyboardOpen = useMobileKeyboardOpen()

  if (keyboardOpen) return null

  const isTopAdmin = hasAnyRole(['admin', 'super-admin', 'super_admin', 'institution-admin', 'institution_admin', 'director'])
  const isScolarite = hasAnyRole(['scolarite', 'scolarité']) && !isTopAdmin
  const isLibrary = hasAnyRole(['library-manager', 'bibliothecaire', 'librarian']) && !isTopAdmin
  const isClubComm = hasAnyRole(['communication-clubs']) && !isTopAdmin
  const isHr = hasAnyRole(['rh', 'hr', 'hr-manager', 'hr_manager']) && !isTopAdmin
  const isDoctorant = hasAnyRole(['doctorant', 'cedoc']) && !isTopAdmin
  const isProfessor = hasAnyRole(['professor', 'vacataire']) && !isTopAdmin
  const isStudent = hasAnyRole(['student']) && !isTopAdmin

  const navItems: NavItem[] = isStudent
    ? [
        { label: t('navigation.home', { defaultValue: 'Accueil' }), path: '/dashboard', icon: LayoutDashboard },
        { label: t('navigation.schedule', { defaultValue: 'Emploi' }), path: '/student/schedule', icon: Calendar },
        { label: t('navigation.card_qr', { defaultValue: 'Carte QR' }), path: '/student/card', icon: QrCode, featured: true },
        { label: t('navigation.grades', { defaultValue: 'Notes' }), path: '/student/grades', icon: BookOpen },
      ]
    : isProfessor
      ? [
          { label: t('navigation.home', { defaultValue: 'Accueil' }), path: '/dashboard', icon: LayoutDashboard },
          { label: t('navigation.schedule', { defaultValue: 'Emploi' }), path: '/professor/schedules', icon: Calendar },
          { label: t('navigation.attendance', { defaultValue: 'Appel QR' }), path: '/professor/quick-attendance', icon: ClipboardCheck, featured: true },
          { label: t('navigation.grades', { defaultValue: 'Notes' }), path: '/professor/grades', icon: BookOpen },
        ]
      : isClubComm
        ? [
            { label: t('navigation.hub_clubs', { defaultValue: 'Hub Clubs' }), path: '/dashboard', icon: Award, featured: true },
            { label: t('navigation.rooms', { defaultValue: 'Salles' }), path: '/admin/clubs-room-requests', icon: Building2 },
            { label: t('navigation.budgets', { defaultValue: 'Budgets' }), path: '/admin/club-finance', icon: Wallet },
          ]
        : isScolarite
          ? [
              { label: t('navigation.home', { defaultValue: 'Accueil' }), path: '/dashboard', icon: LayoutDashboard },
              { label: t('navigation.enrollments', { defaultValue: 'Inscriptions' }), path: '/academic/enrollments', icon: FileSpreadsheet },
              { label: t('navigation.desk', { defaultValue: 'Guichet' }), path: '/admin/guichet', icon: Stamp, featured: true },
              { label: t('navigation.exams', { defaultValue: 'Examens' }), path: '/admin/exams', icon: FileCheck2 },
            ]
          : isHr
            ? [
                { label: t('navigation.home', { defaultValue: 'Accueil' }), path: '/dashboard', icon: LayoutDashboard },
                { label: t('navigation.professors', { defaultValue: 'Profs' }), path: '/professors', icon: Users },
                { label: t('navigation.staff_cards', { defaultValue: 'Cartes Pro' }), path: '/admin/staff-cards', icon: CreditCard, featured: true },
                { label: t('navigation.vacataires', { defaultValue: 'Vacataires' }), path: '/vacataires', icon: Briefcase },
              ]
            : isLibrary
              ? [
                  { label: t('navigation.home', { defaultValue: 'Accueil' }), path: '/dashboard', icon: LayoutDashboard },
                  { label: t('navigation.catalog', { defaultValue: 'Catalogue' }), path: '/admin/library', icon: Library, featured: true },
                  { label: t('navigation.loans', { defaultValue: 'Emprunts' }), path: '/admin/library', icon: BookMarked },
                ]
              : isDoctorant
                ? [
                    { label: t('navigation.home', { defaultValue: 'Accueil' }), path: '/dashboard', icon: LayoutDashboard },
                    { label: 'CEDOC', path: '/cedoc/dashboard', icon: GraduationCap, featured: true },
                    { label: t('navigation.documents', { defaultValue: 'Documents' }), path: '/student/documents', icon: Stamp },
                  ]
                : isTopAdmin
                  ? [
                      { label: t('navigation.home', { defaultValue: 'Pilotage' }), path: '/dashboard', icon: LayoutDashboard },
                      { label: t('navigation.admissions', { defaultValue: 'TAFEM' }), path: '/admin/tafem', icon: FileSpreadsheet },
                      { label: t('navigation.desk', { defaultValue: 'Guichet' }), path: '/admin/guichet', icon: Stamp, featured: true },
                      { label: t('navigation.clubs', { defaultValue: 'Clubs' }), path: '/admin/clubs-communication', icon: Award },
                    ]
                  : [
                      { label: t('navigation.home', { defaultValue: 'Accueil' }), path: '/dashboard', icon: LayoutDashboard },
                    ]

  return (
    <nav
      aria-label={t('navigation.mobile')}
      className="fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border lg:hidden shadow-lg transition-colors"
    >
      <ZelligeFrieze height={3} />
      <div className="px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] flex items-end justify-around">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive =
            item.path === '/dashboard'
              ? location.pathname === '/dashboard'
              : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)

          if (item.featured) {
            return (
              <NavLink
                key={`${item.path}-${item.label}`}
                to={item.path}
                className="flex flex-col items-center justify-center min-w-0 flex-1 -mt-4 select-none touch-target"
              >
                <span
                  className={cn(
                    'w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ring-4 ring-card transition-transform',
                    isActive
                      ? 'bg-amber-400 text-[#0c2340] scale-105'
                      : 'bg-[#0c2340] text-amber-300 hover:scale-105'
                  )}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span
                  className={cn(
                    'text-[10px] mt-1 font-extrabold truncate max-w-full',
                    isActive ? 'text-[#0c2340] dark:text-amber-300' : 'text-foreground'
                  )}
                >
                  {item.label}
                </span>
              </NavLink>
            )
          }

          return (
            <NavLink
              key={`${item.path}-${item.label}`}
              to={item.path}
              className={cn(
                'flex flex-col items-center justify-center min-w-0 flex-1 py-1 px-1 sm:px-3 rounded-xl text-[10px] font-semibold transition-all touch-target select-none min-h-11',
                isActive
                  ? 'text-[#0c2340] dark:text-amber-300 bg-[#0c2340]/10 dark:bg-amber-400/15 font-bold'
                  : 'text-muted-foreground hover:text-foreground dark:hover:text-slate-200'
              )}
            >
              <Icon className={cn('w-5 h-5 mb-0.5 transition-transform', isActive && 'scale-110')} />
              <span className="truncate max-w-full">{item.label}</span>
            </NavLink>
          )
        })}

        <button
          type="button"
          onClick={onOpenSidebar}
          className="flex flex-col items-center justify-center min-w-0 flex-1 py-1 px-1 sm:px-3 rounded-xl text-[10px] font-semibold text-muted-foreground hover:text-foreground dark:hover:text-slate-200 touch-target select-none min-h-11"
          aria-label={t('navigation.open_menu', { defaultValue: 'Ouvrir le menu' })}
        >
          <Menu className="w-5 h-5 mb-0.5 text-[#0c2340] dark:text-amber-300" />
          <span>{t('navigation.menu', { defaultValue: 'Menu' })}</span>
        </button>
      </div>
    </nav>
  )
}
