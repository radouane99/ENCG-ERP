import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  GraduationCap,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import api from '@shared/lib/api'
import PageHeader from '@shared/components/layout/PageHeader'
import { Button } from '@shared/components/ui/Button'
import { cn } from '@shared/lib/utils'

type SectionKey =
  | 'exams'
  | 'deliberation_grades'
  | 'absences_risk'
  | 'guichet_documents'
  | 'library'
  | 'internships_pfe'
  | 'hr_vacataires_clubs'

interface ExamSlot {
  start: string
  end: string
  duration: number
  label: string
}

interface ExamsPolicy {
  slots: ExamSlot[]
  break_minutes: number
  room_capacity_ratio: number
  seating_order_mode: 'alphabetical' | 'cne' | 'anti_cheat_mixed'
  auto_split_strategy: 'balanced' | 'fill_first'
  proctors_per_room: number
  max_proctor_duties_per_day: number
  max_proctor_hours_per_day: number
  equity_overload_delta_hours: number
  max_exams_per_day: number
  min_gap_minutes: number
  absence_justification_hours: number
  reminder_students_days_before: number
  reminder_proctors_days_before: number
  require_copies_discrepancy_reason: boolean
}

interface DeliberationPolicy {
  validation_threshold: number
  eliminatory_threshold: number
  rachat_min_average: number
  rattrapage_cap: number
  default_appeal_window_hours: number
}

interface AbsencesRiskPolicy {
  max_unjustified_warning: number
  max_unjustified_elimination: number
  course_justification_deadline_hours: number
  enforce_course_justification_deadline: boolean
  ai_risk_moderate_threshold: number
  ai_risk_high_threshold: number
}

interface GuichetPolicy {
  sla_warning_hours: number
  max_pending_requests_per_student: number
  followup_reminder_interval_hours: number
  default_signer_title: string
  auto_notify_admins_on_request: boolean
}

interface LibraryPolicy {
  max_active_loans_per_student: number
  default_loan_days: number
  overdue_grace_days: number
  allow_self_renewal: boolean
}

interface InternshipsPolicy {
  min_duration_weeks: number
  max_duration_weeks: number
  require_insurance_before_validation: boolean
  require_school_signature_before_validation: boolean
  max_students_per_supervisor: number
}

interface HrClubsPolicy {
  default_vacataire_hourly_rate: number
  max_annual_vacation_hours: number
  club_event_min_notice_days: number
  club_reminder_days_before: number
  club_bilan_followup_days: number
  cgi_igr_rate_locked: number
}

interface WorkflowPoliciesMap {
  exams: ExamsPolicy
  deliberation_grades: DeliberationPolicy
  absences_risk: AbsencesRiskPolicy
  guichet_documents: GuichetPolicy
  library: LibraryPolicy
  internships_pfe: InternshipsPolicy
  hr_vacataires_clubs: HrClubsPolicy
}

interface WorkflowPoliciesResponse {
  success: boolean
  data: WorkflowPoliciesMap
  defaults: WorkflowPoliciesMap
  meta: {
    cgi_igr_rate_locked: number
    cgi_reference: string
  }
}

interface SectionTab {
  key: SectionKey
  label: string
  shortLabel: string
  description: string
  icon: React.ElementType
}

const TABS: SectionTab[] = [
  {
    key: 'exams',
    label: 'Examens & Convocations',
    shortLabel: 'Examens',
    description: 'Capacité des salles, surveillance, rappels J-2/J-1 et contrôle des copies.',
    icon: CalendarClock,
  },
  {
    key: 'deliberation_grades',
    label: 'Notes, Délibérations LMD & Recours',
    shortLabel: 'Notes & LMD',
    description: 'Seuils de validation, éliminatoire, rachat, plafond rattrapage et fenêtre recours.',
    icon: GraduationCap,
  },
  {
    key: 'absences_risk',
    label: 'Absences & Risque IA',
    shortLabel: 'Absences & IA',
    description: 'Plafonds d’absences injustifiées, délai justificatif cours et seuils de décrochage IA.',
    icon: AlertTriangle,
  },
  {
    key: 'guichet_documents',
    label: 'Guichet Unique & Documents',
    shortLabel: 'Guichet',
    description: 'SLA d’alerte, limite de demandes simultanées, signataire et relances automatiques.',
    icon: FileText,
  },
  {
    key: 'library',
    label: 'Bibliothèque & Prêts',
    shortLabel: 'Bibliothèque',
    description: 'Quota d’emprunts simultanés, durée par défaut, grâce et renouvellement.',
    icon: BookOpen,
  },
  {
    key: 'internships_pfe',
    label: 'Stages, PFE & Conventions',
    shortLabel: 'Stages & PFE',
    description: 'Durées réglementaires, assurance obligatoire, visa école et charge encadrants.',
    icon: Briefcase,
  },
  {
    key: 'hr_vacataires_clubs',
    label: 'Vacataires RH & Clubs',
    shortLabel: 'RH & Clubs',
    description: 'Taux horaire défaut, plafond annuel, préavis clubs, rappels J-X / bilan J+X et IGR 17%.',
    icon: Users,
  },
]

const inputClass =
  'mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-medium text-foreground shadow-sm transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

function NumberField({
  label,
  helper,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string
  helper: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (next: number) => void
}) {
  return (
    <label className="block rounded-xl border border-border/80 bg-card/60 p-4 transition hover:border-primary/40">
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        {unit && (
          <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
            {unit}
          </span>
        )}
      </div>
      <input
        type="number"
        className={inputClass}
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const parsed = step < 1 ? parseFloat(e.target.value) : parseInt(e.target.value, 10)
          if (!Number.isNaN(parsed)) {
            onChange(parsed)
          }
        }}
      />
      <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">{helper}</span>
    </label>
  )
}

function ToggleField({
  label,
  helper,
  checked,
  onChange,
}: {
  label: string
  helper: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
      className={cn(
        'flex w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition',
        checked
          ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800/60 dark:bg-emerald-950/20'
          : 'border-border/80 bg-card/60 hover:border-primary/40'
      )}
    >
      <div>
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{helper}</span>
      </div>
      <span
        className={cn(
          'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-emerald-600' : 'bg-muted-foreground/30'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-6' : 'translate-x-1'
          )}
        />
      </span>
    </button>
  )
}

export default function AdminWorkflowPoliciesPage() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<SectionKey>('exams')
  const [draft, setDraft] = useState<WorkflowPoliciesMap | null>(null)
  const [savingSection, setSavingSection] = useState<SectionKey | null>(null)
  const [resetting, setResetting] = useState<string | null>(null)
  const [confirmGlobalReset, setConfirmGlobalReset] = useState(false)

  const query = useQuery({
    queryKey: ['admin-workflow-policies'],
    queryFn: () =>
      api.get<WorkflowPoliciesResponse>('/admin/workflow-policies').then((res) => res.data),
  })

  useEffect(() => {
    if (query.data?.data) {
      setDraft(structuredClone(query.data.data))
    }
  }, [query.data])

  const dirtySections = useMemo(() => {
    const result: Record<SectionKey, boolean> = {
      exams: false,
      deliberation_grades: false,
      absences_risk: false,
      guichet_documents: false,
      library: false,
      internships_pfe: false,
      hr_vacataires_clubs: false,
    }
    if (!draft || !query.data?.data) return result
    for (const tab of TABS) {
      result[tab.key] = JSON.stringify(draft[tab.key]) !== JSON.stringify(query.data.data[tab.key])
    }
    return result
  }, [draft, query.data])

  const hasAnyDirty = useMemo(
    () => Object.values(dirtySections).some(Boolean),
    [dirtySections]
  )

  function updateField<K extends SectionKey, F extends keyof WorkflowPoliciesMap[K]>(
    section: K,
    field: F,
    value: WorkflowPoliciesMap[K][F]
  ) {
    setDraft((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        [section]: {
          ...prev[section],
          [field]: value,
        },
      }
    })
  }

  async function saveSection(section: SectionKey) {
    if (!draft) return
    setSavingSection(section)
    try {
      const payload =
        section === 'hr_vacataires_clubs'
          ? {
              default_vacataire_hourly_rate: draft.hr_vacataires_clubs.default_vacataire_hourly_rate,
              max_annual_vacation_hours: draft.hr_vacataires_clubs.max_annual_vacation_hours,
              club_event_min_notice_days: draft.hr_vacataires_clubs.club_event_min_notice_days,
              club_reminder_days_before: draft.hr_vacataires_clubs.club_reminder_days_before,
              club_bilan_followup_days: draft.hr_vacataires_clubs.club_bilan_followup_days,
            }
          : draft[section]

      const res = await api.put<WorkflowPoliciesResponse>(
        `/admin/workflow-policies/${section}`,
        payload
      )
      queryClient.setQueryData(['admin-workflow-policies'], (prev: WorkflowPoliciesResponse | undefined) =>
        prev ? { ...prev, data: res.data.data, meta: res.data.meta } : res.data
      )
      if (section === 'exams') {
        void queryClient.invalidateQueries({ queryKey: ['exam-policy'] })
      }
      if (section === 'absences_risk' || section === 'deliberation_grades') {
        void queryClient.invalidateQueries({ queryKey: ['admin-predictive-analytics'] })
      }
      toast.success(
        `Section « ${TABS.find((t) => t.key === section)?.shortLabel ?? section} » enregistrée.`
      )
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Impossible d’enregistrer cette section.'
      toast.error(message)
    } finally {
      setSavingSection(null)
    }
  }

  async function resetPolicy(section?: SectionKey) {
    setResetting(section ?? 'all')
    try {
      const res = await api.post<WorkflowPoliciesResponse>(
        '/admin/workflow-policies/reset',
        section ? { section } : {}
      )
      queryClient.setQueryData(['admin-workflow-policies'], (prev: WorkflowPoliciesResponse | undefined) =>
        prev ? { ...prev, data: res.data.data, meta: res.data.meta } : res.data
      )
      setDraft(structuredClone(res.data.data))
      setConfirmGlobalReset(false)
      void queryClient.invalidateQueries({ queryKey: ['exam-policy'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-predictive-analytics'] })
      toast.success(
        section
          ? `Section « ${TABS.find((t) => t.key === section)?.shortLabel ?? section} » réinitialisée.`
          : 'Toutes les politiques ont été réinitialisées aux valeurs officielles ENCG.'
      )
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
        'Erreur lors de la réinitialisation.'
      toast.error(message)
    } finally {
      setResetting(null)
    }
  }

  const activeMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0]
  const ActiveIcon = activeMeta.icon

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="relative overflow-hidden rounded-2xl border border-[#1E3A5F]/20 bg-gradient-to-br from-[#0F2744] via-[#1B3A5C] to-[#0D2137] p-6 text-white shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 text-xs font-semibold tracking-wide text-[#F5DC8B]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              GOUVERNANCE ZÉRO-CODE • ADMIN-ONLY
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight md:text-3xl">
              Centre de Gouvernance des Workflows
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-white/80">
              Pilotez dynamiquement les règles métier de l’ensemble de l’ERP (Examens, LMD,
              Absences & IA, Guichet, Bibliothèque, Stages/PFE, Vacataires & Clubs) sans aucune
              modification de code ni redéploiement.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasAnyDirty && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/40">
                <ClipboardCheck className="h-3.5 w-3.5" />
                Modifications non enregistrées
              </span>
            )}
            <Link
              to="/admin/operations-suite"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-3.5 py-2 text-xs font-bold text-[#0F2744] transition hover:bg-[#E5C453]"
            >
              Suite Opérationnelle Pro
            </Link>
            <Link
              to="/admin/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Paramètres Institution
            </Link>
            <Button
              variant="outline"
              className="border-white/25 bg-white/10 text-white hover:bg-white/20"
              leadingIcon={<RotateCcw className="h-4 w-4" />}
              isLoading={resetting === 'all'}
              onClick={() => setConfirmGlobalReset(true)}
            >
              Tout réinitialiser
            </Button>
          </div>
        </div>
      </div>

      <PageHeader
        title="Règles actives par domaine métier"
        subtitle="Accès strictement verrouillé à la Direction Générale et aux Administrateurs (HTTP 403 pour tout autre rôle)."
      />

      {query.isPending ? (
        <div role="status" className="rounded-2xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
          Chargement des politiques de gouvernance...
        </div>
      ) : query.isError || !draft ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-red-900">
          <p className="font-semibold">Impossible de charger les politiques de workflows.</p>
          <Button className="mt-3" variant="outline" onClick={() => query.refetch()}>
            Réessayer
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[270px_1fr]">
          {/* Vertical Domain Nav */}
          <nav
            aria-label="Domaines de gouvernance"
            className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.key
              const isDirty = dirtySections[tab.key]
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'flex shrink-0 items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 text-left transition lg:w-full',
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground shadow-md'
                      : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted/40'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-[#F5DC8B]' : 'text-primary')} />
                    <span className="text-sm font-semibold whitespace-nowrap">{tab.shortLabel}</span>
                  </span>
                  {isDirty && (
                    <span
                      title="Modifications non enregistrées"
                      className={cn(
                        'h-2 w-2 rounded-full',
                        isActive ? 'bg-[#F5DC8B]' : 'bg-amber-500'
                      )}
                    />
                  )}
                </button>
              )
            })}

            <div className="hidden rounded-xl border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground lg:mt-2 lg:block">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Journal d’audit actif
              </div>
              <p className="mt-1 leading-relaxed">
                Chaque modification ou réinitialisation est historisée dans le journal Forensique
                Spatie (`workflow_policy_updated`).
              </p>
            </div>
          </nav>

          {/* Active Section Panel */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ActiveIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">{activeMeta.label}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">{activeMeta.description}</p>
                </div>
              </div>
              {dirtySections[activeTab] ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  En attente d’enregistrement
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Synchronisé
                </span>
              )}
            </div>

            <div className="mt-5">
              {activeTab === 'exams' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
                    <div className="text-sm text-foreground">
                      <span className="font-semibold">Synchronisé avec le Studio Examens.</span>{' '}
                      <span className="text-muted-foreground">
                        {draft.exams.slots.length} créneaux configurés • Pause de {draft.exams.break_minutes} min.
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to="/admin/exams/settings"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                      >
                        Ouvrir Studio Créneaux
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        to="/admin/exams/planning"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        Planning Examens
                      </Link>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                      label="Taux d’occupation salle"
                      helper="Pourcentage de la capacité nominale utilisé pour les examens (anti-triche)."
                      value={draft.exams.room_capacity_ratio}
                      min={20}
                      max={100}
                      unit="%"
                      onChange={(v) => updateField('exams', 'room_capacity_ratio', v)}
                    />
                    <NumberField
                      label="Surveillants par salle"
                      helper="Nombre par défaut de surveillants affectés automatiquement par salle."
                      value={draft.exams.proctors_per_room}
                      min={1}
                      max={6}
                      unit="pers."
                      onChange={(v) => updateField('exams', 'proctors_per_room', v)}
                    />
                    <NumberField
                      label="Max examens / étudiant / jour"
                      helper="Plafond de sécurité lors de la génération automatique des créneaux."
                      value={draft.exams.max_exams_per_day}
                      min={1}
                      max={4}
                      unit="épr."
                      onChange={(v) => updateField('exams', 'max_exams_per_day', v)}
                    />
                    <NumberField
                      label="Délai justificatif absence examen"
                      helper="Fenêtre officielle de dépôt du certificat médical pour rattrapage."
                      value={draft.exams.absence_justification_hours}
                      min={12}
                      max={168}
                      unit="h"
                      onChange={(v) => updateField('exams', 'absence_justification_hours', v)}
                    />
                    <NumberField
                      label="Rappel étudiants (J-X)"
                      helper="Envoi automatique du rappel portail/email avant chaque épreuve."
                      value={draft.exams.reminder_students_days_before}
                      min={0}
                      max={7}
                      unit="j"
                      onChange={(v) => updateField('exams', 'reminder_students_days_before', v)}
                    />
                    <NumberField
                      label="Alerte surveillants (J-X)"
                      helper="Notification direction pour remplacer les surveillants non confirmés."
                      value={draft.exams.reminder_proctors_days_before}
                      min={0}
                      max={7}
                      unit="j"
                      onChange={(v) => updateField('exams', 'reminder_proctors_days_before', v)}
                    />
                  </div>
                  <ToggleField
                    label="Motif obligatoire si écart Présents vs Copies"
                    helper="Empêche le scellement du PV lorsqu’un écart est détecté sans justification écrite."
                    checked={draft.exams.require_copies_discrepancy_reason}
                    onChange={(v) => updateField('exams', 'require_copies_discrepancy_reason', v)}
                  />
                </div>
              )}

              {activeTab === 'deliberation_grades' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <NumberField
                    label="Seuil de validation module"
                    helper="Note minimale requise pour valider un module (standard LMD : 10.00/20)."
                    value={draft.deliberation_grades.validation_threshold}
                    min={5}
                    max={15}
                    step={0.25}
                    unit="/20"
                    onChange={(v) => updateField('deliberation_grades', 'validation_threshold', v)}
                  />
                  <NumberField
                    label="Note éliminatoire"
                    helper="En dessous de ce seuil, le module bloque la compensation et génère une alerte."
                    value={draft.deliberation_grades.eliminatory_threshold}
                    min={0}
                    max={9.5}
                    step={0.25}
                    unit="/20"
                    onChange={(v) => updateField('deliberation_grades', 'eliminatory_threshold', v)}
                  />
                  <NumberField
                    label="Moyenne minimale de rachat"
                    helper="Plancher de délibération jury permettant d’envisager un rachat."
                    value={draft.deliberation_grades.rachat_min_average}
                    min={7}
                    max={9.99}
                    step={0.1}
                    unit="/20"
                    onChange={(v) => updateField('deliberation_grades', 'rachat_min_average', v)}
                  />
                  <NumberField
                    label="Plafond de validation après rattrapage (VAR)"
                    helper="Note maximale attribuée si le module est validé en session de rattrapage."
                    value={draft.deliberation_grades.rattrapage_cap}
                    min={10}
                    max={20}
                    step={0.25}
                    unit="/20"
                    onChange={(v) => updateField('deliberation_grades', 'rattrapage_cap', v)}
                  />
                  <NumberField
                    label="Fenêtre de recours par défaut"
                    helper="Durée d’ouverture automatique des réclamations après publication des notes."
                    value={draft.deliberation_grades.default_appeal_window_hours}
                    min={1}
                    max={168}
                    unit="h"
                    onChange={(v) => updateField('deliberation_grades', 'default_appeal_window_hours', v)}
                  />
                </div>
              )}

              {activeTab === 'absences_risk' && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                      label="Seuil d’alerte absences injustifiées"
                      helper="Nombre d’absences non justifiées déclenchant un avertissement pédagogique."
                      value={draft.absences_risk.max_unjustified_warning}
                      min={1}
                      max={15}
                      unit="abs."
                      onChange={(v) => updateField('absences_risk', 'max_unjustified_warning', v)}
                    />
                    <NumberField
                      label="Seuil d’élimination / conseil"
                      helper="Plafond d’absences non justifiées pouvant entraîner une sanction ou interdiction d’examen."
                      value={draft.absences_risk.max_unjustified_elimination}
                      min={2}
                      max={30}
                      unit="abs."
                      onChange={(v) => updateField('absences_risk', 'max_unjustified_elimination', v)}
                    />
                    <NumberField
                      label="Délai justificatif absence cours"
                      helper="Délai maximal pour déposer un justificatif d’absence aux séances ordinaires."
                      value={draft.absences_risk.course_justification_deadline_hours}
                      min={12}
                      max={336}
                      unit="h"
                      onChange={(v) => updateField('absences_risk', 'course_justification_deadline_hours', v)}
                    />
                    <NumberField
                      label="Score IA — Risque Modéré"
                      helper="À partir de ce score (0–100), l’étudiant apparaît en surveillance modérée."
                      value={draft.absences_risk.ai_risk_moderate_threshold}
                      min={10}
                      max={80}
                      unit="pts"
                      onChange={(v) => updateField('absences_risk', 'ai_risk_moderate_threshold', v)}
                    />
                    <NumberField
                      label="Score IA — Risque Élevé"
                      helper="À partir de ce score (0–100), l’étudiant remonte en alerte critique direction."
                      value={draft.absences_risk.ai_risk_high_threshold}
                      min={30}
                      max={95}
                      unit="pts"
                      onChange={(v) => updateField('absences_risk', 'ai_risk_high_threshold', v)}
                    />
                  </div>
                  <ToggleField
                    label="Bloquer les justificatifs de cours hors délai"
                    helper="Si activé, l’ERP rejette automatiquement tout dépôt dépassant le délai configuré ci-dessus."
                    checked={draft.absences_risk.enforce_course_justification_deadline}
                    onChange={(v) =>
                      updateField('absences_risk', 'enforce_course_justification_deadline', v)
                    }
                  />
                </div>
              )}

              {activeTab === 'guichet_documents' && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                      label="Délai SLA d’alerte"
                      helper="Temps maximal recommandé avant qu’une demande soit signalée en retard."
                      value={draft.guichet_documents.sla_warning_hours}
                      min={4}
                      max={336}
                      unit="h"
                      onChange={(v) => updateField('guichet_documents', 'sla_warning_hours', v)}
                    />
                    <NumberField
                      label="Max demandes actives / étudiant"
                      helper="Empêche le spam en limitant le nombre de demandes simultanément en attente."
                      value={draft.guichet_documents.max_pending_requests_per_student}
                      min={1}
                      max={20}
                      unit="dem."
                      onChange={(v) =>
                        updateField('guichet_documents', 'max_pending_requests_per_student', v)
                      }
                    />
                    <NumberField
                      label="Intervalle de relance automatique"
                      helper="Fréquence minimale des notifications portail envoyées aux agents sur les demandes échues."
                      value={draft.guichet_documents.followup_reminder_interval_hours}
                      min={6}
                      max={168}
                      unit="h"
                      onChange={(v) =>
                        updateField('guichet_documents', 'followup_reminder_interval_hours', v)
                      }
                    />
                    <label className="block rounded-xl border border-border/80 bg-card/60 p-4">
                      <span className="text-sm font-semibold text-foreground">
                        Signataire officiel par défaut
                      </span>
                      <input
                        type="text"
                        maxLength={160}
                        className={inputClass}
                        value={draft.guichet_documents.default_signer_title}
                        onChange={(e) =>
                          updateField('guichet_documents', 'default_signer_title', e.target.value)
                        }
                      />
                      <span className="mt-2 block text-xs text-muted-foreground">
                        Mention affichée sur les attestations et documents administratifs générés.
                      </span>
                    </label>
                  </div>
                  <ToggleField
                    label="Notifier automatiquement les administrateurs"
                    helper="Envoie une notification portail à l’équipe admin à chaque nouvelle demande déposée."
                    checked={draft.guichet_documents.auto_notify_admins_on_request}
                    onChange={(v) =>
                      updateField('guichet_documents', 'auto_notify_admins_on_request', v)
                    }
                  />
                </div>
              )}

              {activeTab === 'library' && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                      label="Max emprunts simultanés"
                      helper="Nombre maximal d’ouvrages actifs qu’un usager peut détenir en même temps."
                      value={draft.library.max_active_loans_per_student}
                      min={1}
                      max={15}
                      unit="livres"
                      onChange={(v) => updateField('library', 'max_active_loans_per_student', v)}
                    />
                    <NumberField
                      label="Durée d’emprunt par défaut"
                      helper="Date de retour calculée automatiquement lors de l’enregistrement d’un prêt."
                      value={draft.library.default_loan_days}
                      min={1}
                      max={90}
                      unit="jours"
                      onChange={(v) => updateField('library', 'default_loan_days', v)}
                    />
                    <NumberField
                      label="Délai de grâce avant retard"
                      helper="Jours de tolérance accordés après l’échéance avant alerte de retard."
                      value={draft.library.overdue_grace_days}
                      min={0}
                      max={14}
                      unit="jours"
                      onChange={(v) => updateField('library', 'overdue_grace_days', v)}
                    />
                  </div>
                  <ToggleField
                    label="Autoriser le renouvellement des prêts"
                    helper="Permet la prolongation d’un emprunt lorsque aucun autre lecteur n’est en file d’attente."
                    checked={draft.library.allow_self_renewal}
                    onChange={(v) => updateField('library', 'allow_self_renewal', v)}
                  />
                </div>
              )}

              {activeTab === 'internships_pfe' && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                      label="Durée minimale d’un stage"
                      helper="Borne inférieure réglementaire pour les conventions de stage et PFE."
                      value={draft.internships_pfe.min_duration_weeks}
                      min={1}
                      max={24}
                      unit="sem."
                      onChange={(v) => updateField('internships_pfe', 'min_duration_weeks', v)}
                    />
                    <NumberField
                      label="Durée maximale d’un stage"
                      helper="Borne supérieure réglementaire avant validation pédagogique."
                      value={draft.internships_pfe.max_duration_weeks}
                      min={4}
                      max={52}
                      unit="sem."
                      onChange={(v) => updateField('internships_pfe', 'max_duration_weeks', v)}
                    />
                    <NumberField
                      label="Quota max étudiants / encadrant"
                      helper="Empêche la surcharge d’un professeur encadrant sur les stages/PFE actifs."
                      value={draft.internships_pfe.max_students_per_supervisor}
                      min={1}
                      max={30}
                      unit="étud."
                      onChange={(v) => updateField('internships_pfe', 'max_students_per_supervisor', v)}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <ToggleField
                      label="Assurance vérifiée obligatoire"
                      helper="Exige la vérification de l’attestation d’assurance avant d’approuver le stage."
                      checked={draft.internships_pfe.require_insurance_before_validation}
                      onChange={(v) =>
                        updateField('internships_pfe', 'require_insurance_before_validation', v)
                      }
                    />
                    <ToggleField
                      label="Signature école obligatoire"
                      helper="Impose le visa de la convention par l’établissement avant validation pédagogique."
                      checked={draft.internships_pfe.require_school_signature_before_validation}
                      onChange={(v) =>
                        updateField(
                          'internships_pfe',
                          'require_school_signature_before_validation',
                          v
                        )
                      }
                    />
                  </div>
                </div>
              )}

              {activeTab === 'hr_vacataires_clubs' && (
                <div className="space-y-4">
                  {/* Immutable Moroccan Legal Lock Banner */}
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-200/80 text-amber-900">
                        <Lock className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold">
                          Retenue à la source IGR Vacataires : {query.data.meta.cgi_igr_rate_locked}%
                          (Verrouillé légalement)
                        </p>
                        <p className="text-xs text-amber-900/80">
                          {query.data.meta.cgi_reference} — Ce taux fiscal marocain est non
                          modifiable côté interface comme côté API afin de garantir la conformité
                          légale.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      NON MODIFIABLE
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                      label="Taux horaire vacataire par défaut"
                      helper="Référence indicative lors de la préparation de nouveaux contrats de vacation."
                      value={draft.hr_vacataires_clubs.default_vacataire_hourly_rate}
                      min={100}
                      max={2000}
                      step={10}
                      unit="MAD/h"
                      onChange={(v) =>
                        updateField('hr_vacataires_clubs', 'default_vacataire_hourly_rate', v)
                      }
                    />
                    <NumberField
                      label="Plafond annuel d’heures de vacation"
                      helper="Limite annuelle d’heures recommandée par enseignant vacataire."
                      value={draft.hr_vacataires_clubs.max_annual_vacation_hours}
                      min={10}
                      max={300}
                      unit="h/an"
                      onChange={(v) =>
                        updateField('hr_vacataires_clubs', 'max_annual_vacation_hours', v)
                      }
                    />
                    <NumberField
                      label="Préavis minimal événement club"
                      helper="Délai minimal recommandé entre le dépôt de la demande et la date d’événement."
                      value={draft.hr_vacataires_clubs.club_event_min_notice_days}
                      min={1}
                      max={60}
                      unit="jours"
                      onChange={(v) =>
                        updateField('hr_vacataires_clubs', 'club_event_min_notice_days', v)
                      }
                    />
                    <NumberField
                      label="Rappel club avant événement (J-X)"
                      helper="Utilisé par le cron quotidien `encg:clubs-reminders`."
                      value={draft.hr_vacataires_clubs.club_reminder_days_before}
                      min={1}
                      max={14}
                      unit="jours"
                      onChange={(v) =>
                        updateField('hr_vacataires_clubs', 'club_reminder_days_before', v)
                      }
                    />
                    <NumberField
                      label="Relance bilan & archivage club (J+X)"
                      helper="Nombre de jours après l’événement avant relance de clôture PDF."
                      value={draft.hr_vacataires_clubs.club_bilan_followup_days}
                      min={1}
                      max={30}
                      unit="jours"
                      onChange={(v) =>
                        updateField('hr_vacataires_clubs', 'club_bilan_followup_days', v)
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section Actions Footer */}
            <div className="mt-6 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                variant="outline"
                leadingIcon={<RotateCcw className="h-4 w-4" />}
                isLoading={resetting === activeTab}
                onClick={() => resetPolicy(activeTab)}
              >
                Réinitialiser cette section
              </Button>
              <Button
                leadingIcon={<Save className="h-4 w-4" />}
                isLoading={savingSection === activeTab}
                disabled={!dirtySections[activeTab]}
                onClick={() => saveSection(activeTab)}
              >
                Enregistrer cette section
              </Button>
            </div>
          </section>
        </div>
      )}

      {/* Global Reset Confirmation Modal */}
      {confirmGlobalReset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <h3 id="reset-modal-title" className="text-lg font-bold text-foreground">
              Réinitialiser toutes les politiques ?
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Cette action rétablit les valeurs officielles ENCG Fès sur les 7 domaines de
              gouvernance (y compris les créneaux d’examens). L’opération sera tracée dans le
              journal d’audit.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmGlobalReset(false)}>
                Annuler
              </Button>
              <Button
                variant="destructive"
                isLoading={resetting === 'all'}
                onClick={() => resetPolicy()}
              >
                Confirmer la réinitialisation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
