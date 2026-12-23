import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  CalendarCheck,
  ClipboardList,
  Download,
  FileCheck2,
  IdCard,
  MailCheck,
  RefreshCw,
  Scale,
  ScanLine,
  Stamp,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react'
import api from '@shared/lib/api'
import { useAuthStore } from '@/stores/authStore'
import { runAsyncExportJob } from '@shared/lib/exportJobs'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'
import OperationalWorkspace from '../components/OperationalWorkspace'

export default function ScolariteDashboard() {
  const { user } = useAuthStore()

  const { data: stats, isFetching, refetch } = useQuery({
    queryKey: ['scolarite-dashboard-stats'],
    queryFn: async () => {
      const res = await api.get('/dashboard/stats')
      return res.data?.data ?? {}
    },
    refetchInterval: 30000,
  })

  const studentsCount = Number(stats?.activeStudentsCount ?? stats?.studentsCount ?? 0)
  const pendingAdmissions = Number(stats?.pendingStudentsCount ?? 0)
  const pendingRequests = Array.isArray(stats?.pendingRequests) ? stats.pendingRequests : []
  const upcomingExams = Number(stats?.examStats?.upcomingCount ?? 0)

  const quickActions = [
    { label: 'Guichet Unique (SLA)', sub: 'Attestations & relevés', to: '/admin/guichet', icon: Stamp, color: 'bg-primary/10 text-primary border-primary/20' },
    { label: 'Nouvelles Inscriptions', sub: 'TAFEM / CNAEM', to: '/academic/enrollments', icon: UserPlus, color: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border-[#2A7B76]/25' },
    { label: 'Réinscriptions 2A–5A', sub: 'Anciens étudiants', to: '/admin/reinscriptions', icon: RefreshCw, color: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border-[#C88A1B]/25' },
    { label: 'Suivi des Absences', sub: 'Justificatifs & seuils', to: '/admin/absences', icon: UserX, color: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border-[#A31F24]/20' },
    { label: 'Examens & Convocations', sub: 'Salles & tables PDF', to: '/admin/convocations', icon: MailCheck, color: 'bg-primary/10 text-primary border-primary/20' },
    { label: 'Cartes & Pass Campus', sub: 'Édition & QR', to: '/admin/student-cards', icon: IdCard, color: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border-[#2A7B76]/25' },
    { label: 'Scanner QR Examens', sub: 'Émargement live', to: '/admin/exams/scan', icon: ScanLine, color: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border-[#C88A1B]/25' },
    { label: 'Crédits & Dérogations', sub: 'Parcours LMD', to: '/academic/credits-derogations', icon: Scale, color: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border-[#A31F24]/20' },
  ]

  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />
        <div className="relative z-10 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.09em] bg-white/10 text-[#DFA642] border border-white/15">
              <KhatamStar size={11} className="text-[#DFA642]" />
              Service de la Scolarité · ENCG Fès
            </div>
            <h1 className="erp-page-title text-white">
              Poste Opérationnel Scolarité & Guichet
            </h1>
            <p className="text-xs sm:text-sm text-white/80">
              Bonjour {user?.name || 'Agent Scolarité'} — Traitement des dossiers étudiants, convocations et délivrance certifiée.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/today"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] text-xs font-extrabold transition-colors shadow-sm"
            >
              <Stamp className="w-3.5 h-3.5" />
              Bureau Rapide (1-Clic)
            </Link>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Actualiser
            </button>
            <button
              type="button"
              onClick={() => void runAsyncExportJob({
                endpoint: '/students/bulk-export-zip',
                params: { document_type: 'REL_NOTES' },
                label: 'Export Lots Dossiers (ZIP)',
                fallbackFilename: 'Lots_Dossiers_ENCG.zip',
              })}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#DFA642]" />
              Export Lots Dossiers (ZIP)
            </button>
          </div>
        </div>
      </div>

      {/* 4 Balanced KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#133A72]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Étudiants Actifs</span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2">{studentsCount.toLocaleString('fr-MA')}</div>
          <Link to="/admin/students" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Annuaire complet →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#C88A1B]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Guichet en Attente</span>
            <Stamp className="w-4 h-4 text-[#C88A1B]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-[#9A670E] dark:text-[#DFA642] tabular-nums mt-2">{pendingRequests.length}</div>
          <Link to="/admin/guichet" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Traiter la file SLA →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#2A7B76]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Préinscriptions</span>
            <FileCheck2 className="w-4 h-4 text-[#2A7B76]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums mt-2">{pendingAdmissions}</div>
          <Link to="/academic/enrollments" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Vérifier les dossiers →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#A31F24]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Sessions d'Examens</span>
            <CalendarCheck className="w-4 h-4 text-[#A31F24]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2">{upcomingExams}</div>
          <Link to="/admin/exams" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Planifier & convoquer →
          </Link>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border/80">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
              Opérations Quotidiennes de Scolarité
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">Accès direct aux registres, examens et éditions officielles.</p>
          </div>
          <Link to="/admin/document-registry" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
            <ClipboardList className="w-3.5 h-3.5" /> Registre PDF certifiés →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {quickActions.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-start gap-3 p-4 rounded-xl border border-border bg-muted/25 hover:bg-card hover:border-primary/40 transition-colors"
              >
                <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${item.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{item.sub}</div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Operational Follow-up Workspace */}
      <OperationalWorkspace />
    </div>
  )
}
