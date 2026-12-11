import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  ArrowRightLeft,
  Award,
  Book,
  Calculator,
  Calendar,
  ClipboardList,
  RefreshCw,
  Scale,
  Stamp,
  Users,
} from 'lucide-react'
import api from '@shared/lib/api'
import { useAuthStore } from '@/stores/authStore'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'

const IGR_RATE = 0.17

export default function DepartmentHeadDashboard() {
  const { user } = useAuthStore()

  // Interactive workload balance simulator (Permanents vs Vacataires)
  const [totalHoursNeeded, setTotalHoursNeeded] = useState(1440)
  const [permanentCount, setPermanentCount] = useState(5)
  const [statutoryHoursPerProf, setStatutoryHoursPerProf] = useState(240)
  const [hourlyRateMad, setHourlyRateMad] = useState(300)

  const { data: stats, isFetching, refetch } = useQuery({
    queryKey: ['dept-head-dashboard-stats'],
    queryFn: async () => {
      const [dashRes, parapheurRes, appealsRes] = await Promise.allSettled([
        api.get('/dashboard/stats'),
        api.get('/parapheur/counters'),
        api.get('/professor-portal/grade-appeals'),
      ])
      return {
        dashboard: dashRes.status === 'fulfilled' ? dashRes.value.data?.data ?? {} : {},
        parapheur: parapheurRes.status === 'fulfilled' ? parapheurRes.value.data?.data ?? parapheurRes.value.data ?? {} : {},
        appeals: appealsRes.status === 'fulfilled' ? (Array.isArray(appealsRes.value.data?.data) ? appealsRes.value.data.data : []) : [],
      }
    },
  })

  const pendingVisas = Number(stats?.parapheur?.pending_department ?? stats?.parapheur?.pending ?? 0)
  const pendingAppeals = (stats?.appeals ?? []).filter((a: any) => a.status === 'pending' || a.status === 'open').length
  const activeModules = Number(stats?.dashboard?.activeModulesCount ?? 0)
  const attendanceRate = Number(stats?.dashboard?.attendanceRate ?? 88)

  const permanentCapacity = permanentCount * statutoryHoursPerProf
  const vacationHoursNeeded = Math.max(0, totalHoursNeeded - permanentCapacity)
  const coveragePct = totalHoursNeeded > 0 ? Math.min(100, Math.round((permanentCapacity / totalHoursNeeded) * 100)) : 100
  const grossVacationBudget = vacationHoursNeeded * hourlyRateMad
  const igrWithholding = Math.round(grossVacationBudget * IGR_RATE)
  const netVacationBudget = grossVacationBudget - igrWithholding

  const leadershipLinks = [
    { label: 'Parapheur Électronique (Visas)', sub: 'Niveau 2 · Visa Chef de Département', to: '/admin/parapheur', icon: Stamp },
    { label: 'Affectations Pédagogiques', sub: 'Répartition des modules CM/TD', to: '/admin/professor-assignments', icon: ClipboardList },
    { label: 'Recours & Réclamations (48h)', sub: 'Arbitrage notes & vérifications', to: '/admin/grade-appeals', icon: Scale },
    { label: 'Délibérations & PV Apogée', sub: 'Jurys semestriels LMD', to: '/admin/grades/pv', icon: Calculator },
    { label: 'Cahiers de Textes', sub: 'Avancement des syllabus', to: '/admin/textbooks', icon: Book },
    { label: 'Substitutions & Remplacements', sub: 'Continuité pédagogique', to: '/admin/substitutions', icon: ArrowRightLeft },
    { label: 'Emplois du Temps (EDT)', sub: 'Sections CM & sous-groupes TD', to: '/admin/ai-timetable-scheduler', icon: Calendar },
    { label: 'Évaluations ANEAQ', sub: 'Qualité des enseignements', to: '/admin/evaluations', icon: Award },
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
              Direction de Département & Filière · ENCG Fès
            </div>
            <h1 className="erp-page-title text-white">
              Pilotage Pédagogique de Département
            </h1>
            <p className="text-xs sm:text-sm text-white/80">
              {user?.name || 'Responsable Pédagogique'} — Visas parapheur, équilibre des charges horaires et suivi qualité LMD.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold transition-colors cursor-pointer self-start lg:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#C88A1B]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Visas Parapheur</span>
            <Stamp className="w-4 h-4 text-[#C88A1B]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-[#9A670E] dark:text-[#DFA642] tabular-nums mt-2">{pendingVisas}</div>
          <Link to="/admin/parapheur" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Signer les visas →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#A31F24]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Recours Notes 48h</span>
            <Scale className="w-4 h-4 text-[#A31F24]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2">{pendingAppeals}</div>
          <Link to="/admin/grade-appeals" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Examiner les recours →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#133A72]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Modules Actifs</span>
            <Book className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2">{activeModules}</div>
          <Link to="/admin/textbooks" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Suivi cahiers de textes →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#2A7B76]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Assiduité Moyenne</span>
            <Users className="w-4 h-4 text-[#2A7B76]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums mt-2">{attendanceRate}%</div>
          <Link to="/admin/evaluations" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Rapports ANEAQ →
          </Link>
        </div>
      </div>

      {/* Workload Balance Simulator (Permanents vs Vacataires + CGI 17% IGR) */}
      <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-border/80">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
              Simulateur d'Équilibre des Charges (Permanents vs Vacataires)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Estimez le volume d'heures à couvrir en vacation et l'impact budgétaire selon l'article 73-II-F du CGI (IGR 17 %).
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25 tabular-nums">
            Couverture Permanents : {coveragePct}%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Volume horaire total requis (h)</span>
            <input
              type="number"
              min={0}
              step={20}
              value={totalHoursNeeded}
              onChange={(e) => setTotalHoursNeeded(Math.max(0, Number(e.target.value)))}
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Professeurs Permanents</span>
            <input
              type="number"
              min={0}
              value={permanentCount}
              onChange={(e) => setPermanentCount(Math.max(0, Number(e.target.value)))}
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Charge statutaire / prof (h)</span>
            <input
              type="number"
              min={0}
              step={20}
              value={statutoryHoursPerProf}
              onChange={(e) => setStatutoryHoursPerProf(Math.max(0, Number(e.target.value)))}
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-foreground">
            <span>Taux horaire vacation (MAD)</span>
            <input
              type="number"
              min={0}
              step={50}
              value={hourlyRateMad}
              onChange={(e) => setHourlyRateMad(Math.max(0, Number(e.target.value)))}
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-sm tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-muted/35 border border-border">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">Heures à pourvoir (Vac.)</span>
            <span className="text-xl font-bold text-primary tabular-nums">{vacationHoursNeeded} h</span>
          </div>
          <div className="p-3.5 rounded-xl bg-muted/35 border border-border">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">Enveloppe Brute</span>
            <span className="text-xl font-bold text-foreground tabular-nums">{grossVacationBudget.toLocaleString('fr-MA')} MAD</span>
          </div>
          <div className="p-3.5 rounded-xl bg-[#A31F24]/6 border border-[#A31F24]/20">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#A31F24] dark:text-[#E57376] block">Retenue IGR (17%)</span>
            <span className="text-xl font-bold text-[#A31F24] dark:text-[#E57376] tabular-nums">{igrWithholding.toLocaleString('fr-MA')} MAD</span>
          </div>
          <div className="p-3.5 rounded-xl bg-[#2A7B76]/8 border border-[#2A7B76]/25">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#1F615D] dark:text-[#66C7C1] block">Net à Liquider</span>
            <span className="text-xl font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums">{netVacationBudget.toLocaleString('fr-MA')} MAD</span>
          </div>
        </div>
      </div>

      {/* Modules & Workflows Grid */}
      <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
        <h2 className="text-base sm:text-lg font-bold text-foreground pb-3 border-b border-border/80" style={{ fontFamily: 'var(--font-academic)' }}>
          Modules de Gouvernance Pédagogique
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {leadershipLinks.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-start gap-3 p-4 rounded-xl border border-border bg-muted/25 hover:bg-card hover:border-primary/40 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">{item.label}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{item.sub}</div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
