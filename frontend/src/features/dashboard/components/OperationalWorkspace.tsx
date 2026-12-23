import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import api from '@shared/lib/api'
import { useAuthStore } from '@/stores/authStore'
import {
  Bell, Clock, AlertTriangle, Database, CheckCircle2,
  ChevronDown, RefreshCw, UserCheck, Inbox, FileCheck, ArrowUpRight,
  AlertCircle, Send, ShieldAlert, Search, X, Sparkles, Eye,
  ShieldCheck, HardDriveDownload,
} from 'lucide-react'
import { cn, cleanUtf8Text } from '@shared/lib/utils'
import { openAuthenticatedUrl } from '@shared/lib/documentAccess'

const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  processing: 'En cours',
  ready: 'Prête',
  approved: 'Approuvée',
  rejected: 'Rejetée',
  collected: 'Retirée',
}

function formatStatusLabel(status: string): string {
  return STATUS_LABELS[String(status || '').toLowerCase()] || status
}

function toLocalDatetimeInput(hoursAhead: number): string {
  const d = new Date(Date.now() + hoursAhead * 3600 * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

type NotifCategory = 'notes' | 'documents' | 'absences' | 'clubs' | 'autres'

const NOTIF_CATEGORY_LABELS: Record<NotifCategory, string> = {
  notes: 'Notes & Examens',
  documents: 'Documents & Guichet',
  absences: 'Absences',
  clubs: 'Clubs & Campus',
  autres: 'Autres',
}

function classifyNotificationCategory(title?: string): NotifCategory {
  const t = String(title || '').toLowerCase()
  if (t.includes('note') || t.includes('examen') || t.includes('délibération') || t.includes('deliberation') || t.includes('rattrapage')) {
    return 'notes'
  }
  if (t.includes('document') || t.includes('attestation') || t.includes('relevé') || t.includes('releve') || t.includes('demande') || t.includes('convention')) {
    return 'documents'
  }
  if (t.includes('absence') || t.includes('justificatif') || t.includes('assiduité')) {
    return 'absences'
  }
  if (t.includes('club') || t.includes('événement') || t.includes('evenement') || t.includes('salle')) {
    return 'clubs'
  }
  return 'autres'
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} Mo`
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`
}

interface FollowupRequest {
  id: number
  label: string
  person: string
  status: string
  due_at: string | null
  assigned_to: number | null
  revision: number
  overdue: boolean
  email_state?: 'accepted' | 'failed' | 'unknown'
}

interface Agent {
  id: number
  name: string
}

function RetryDocumentEmail({ id }: { id: number }) {
  const client = useQueryClient()
  const retry = useMutation({
    mutationFn: () => api.post(`/admin/document-requests/${id}/send-email-notification`),
    onSuccess: response => {
      toast.success(response.data.message)
      void client.invalidateQueries({ queryKey: ['operational-workspace'] })
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || 'Nouvelle tentative refusée.')
  })

  return (
    <button
      type="button"
      disabled={retry.isPending}
      onClick={() => retry.mutate()}
      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/30 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-all cursor-pointer disabled:opacity-50"
    >
      <RefreshCw className={cn("w-3.5 h-3.5", retry.isPending && "animate-spin")} />
      <span>{retry.isPending ? 'Envoi en cours…' : `Réessayer l'email (#${id})`}</span>
    </button>
  )
}

interface Workspace {
  staff: boolean
  tasks: { label: string; count: number; url: string }[]
  requests: FollowupRequest[]
  agents?: Agent[]
  quality?: {
    duplicate_cne_groups: number
    missing_cne: number
    registrations_without_group: number | null
    academic_year: string | null
    modules_without_assignment?: number | null
    duplicate_cne_samples?: { cne: string; count: number }[]
    missing_cne_ids?: number[]
  }
  backup?: {
    created_at?: string
    bytes?: number
    filename?: string
    restore_verified?: boolean
    restored_at?: string
    error?: string
  } | null
  notification_activity?: {
    id: string
    notifiable_id: number
    recipient_name?: string | null
    data: { title?: string }
    read_at: string | null
    created_at?: string | null
  }[]
  transport_logs?: {
    id: number
    type: string
    recipient: string
    status: string
  }[]
}

function FollowupForm({ row, agents }: { row: FollowupRequest; agents: Agent[] }) {
  const client = useQueryClient()
  const [showSlaOptions, setShowSlaOptions] = useState(false)
  const [agent, setAgent] = useState(String(row.assigned_to || ''))
  const [due, setDue] = useState('')
  const [reason, setReason] = useState('')

  const approve = useMutation({
    mutationFn: () => api.patch(`/admin/document-requests/${row.id}/status`, { status: 'approved' }),
    onSuccess: () => {
      toast.success(`Demande #${row.id} validée & document certifié signé !`)
      void client.invalidateQueries({ queryKey: ['operational-workspace'] })
      void client.invalidateQueries({ queryKey: ['admin-document-requests'] })
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || 'Validation impossible.'),
  })

  const save = useMutation({
    mutationFn: () => api.patch(`/workspace/requests/${row.id}/followup`, {
      assigned_to: agent ? Number(agent) : null,
      due_at: due ? new Date(due).toISOString() : null,
      revision: row.revision,
      reason
    }),
    onSuccess: () => {
      toast.success('Suivi SLA enregistré.')
      setShowSlaOptions(false)
      void client.invalidateQueries({ queryKey: ['operational-workspace'] })
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || 'Suivi non enregistré.')
  })

  const assignedAgentName = agents.find(a => String(a.id) === String(row.assigned_to))?.name

  return (
    <div className="rounded-xl border border-border bg-muted/25 hover:border-primary/35 transition-colors overflow-hidden">
      {/* Compact 1-Line Practical Row */}
      <div className="p-3 sm:px-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="flex h-6 px-1.5 items-center justify-center rounded-md bg-primary/10 text-primary text-[11px] font-mono font-bold tabular-nums shrink-0">
            #{row.id}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-foreground truncate">{cleanUtf8Text(row.person)}</span>
              <span className="text-xs text-muted-foreground font-medium truncate">· {cleanUtf8Text(row.label)}</span>
            </div>
            {(assignedAgentName || row.due_at) && (
              <div className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                {assignedAgentName && <span>Agent : <strong>{assignedAgentName}</strong></span>}
                {row.due_at && <span>Échéance : <strong>{new Date(row.due_at).toLocaleString('fr-FR')}</strong></span>}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <span className={cn(
            "inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border",
            row.overdue
              ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800"
              : "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
          )}>
            <Clock className="w-3 h-3" />
            <span>{formatStatusLabel(row.status)}</span>
            {row.overdue && " · Retard"}
          </span>

          <button
            type="button"
            onClick={() => openAuthenticatedUrl(`/api/v1/admin/document-requests/${row.id}/preview`)}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-[#1a3673] dark:text-blue-300 text-[11px] font-bold transition cursor-pointer"
            title="Vérifier l'aperçu PDF officiel avant validation"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Aperçu</span>
          </button>

          <button
            type="button"
            disabled={approve.isPending}
            onClick={() => approve.mutate()}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition cursor-pointer disabled:opacity-50"
            title="Valider et signer le document officiel"
          >
            {approve.isPending ? <RefreshCw className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{approve.isPending ? 'Validation…' : 'Valider'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSlaOptions(v => !v)}
            className={cn(
              "inline-flex items-center justify-center h-7 w-7 rounded-lg border transition cursor-pointer",
              showSlaOptions
                ? "bg-[#1a3673] text-white border-[#1a3673]"
                : "bg-white dark:bg-slate-800 text-slate-500 hover:text-foreground border-slate-200 dark:border-slate-700"
            )}
            title="Options avancées SLA (déléguer à un agent ou fixer une échéance)"
          >
            <Clock className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Optional Collapsible SLA Dispatching Form */}
      {showSlaOptions && (
        <form
          onSubmit={event => {
            event.preventDefault()
            if (!save.isPending) save.mutate()
          }}
          className="grid gap-3 border-t border-border bg-slate-50/80 dark:bg-slate-900/50 p-3.5 sm:grid-cols-2 animate-in fade-in"
        >
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Déléguer à un agent (optionnel)
            </label>
            <select
              aria-label={`Responsable demande ${row.id}`}
              value={agent}
              onChange={event => setAgent(event.target.value)}
              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-primary"
            >
              <option value="">Non affectée</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Échéance SLA
              </label>
              <div className="flex items-center gap-1">
                {[24, 48, 72].map(h => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setDue(toLocalDatetimeInput(h))}
                    className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 text-[#1a3673] dark:text-blue-300 text-[10px] font-bold cursor-pointer"
                  >
                    +{h}h
                  </button>
                ))}
              </div>
            </div>
            <input
              aria-label={`Échéance demande ${row.id}`}
              type="datetime-local"
              value={due}
              onChange={event => setDue(event.target.value)}
              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-primary"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Motif (min. 10 car.)
              </label>
              <div className="flex flex-wrap items-center gap-1">
                {[
                  'Traitement prioritaire scolarité',
                  'Vérification dossier académique',
                  'Réaffectation vers agent disponible',
                ].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReason(preset)}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-slate-600 dark:text-slate-300 text-[10px] font-semibold cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                aria-label={`Motif demande ${row.id}`}
                required
                minLength={10}
                maxLength={1000}
                placeholder="Justification administrative..."
                value={reason}
                onChange={event => setReason(event.target.value)}
                className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-primary"
              />
              <button
                disabled={save.isPending || reason.trim().length < 10}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold text-primary-foreground bg-primary hover:bg-secondary transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                {save.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Enregistrer</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}

export default function OperationalWorkspace() {
  const user = useAuthStore(state => state.user)
  const queryClient = useQueryClient()
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    requests: false,
    quality: false,
    backup: false,
    notifications: false,
  })
  const [requestSearch, setRequestSearch] = useState('')
  const [requestFilter, setRequestFilter] = useState<'all' | 'pending' | 'overdue' | 'unassigned'>('all')
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [notifCategory, setNotifCategory] = useState<'all' | NotifCategory>('all')
  const [notifSearch, setNotifSearch] = useState('')

  const triggerBackupMutation = useMutation({
    mutationFn: () => api.post('/admin/global-control/backup-now'),
    onSuccess: (response) => {
      toast.success(response.data?.message || 'Sauvegarde compressée créée avec succès.')
      void queryClient.invalidateQueries({ queryKey: ['operational-workspace'] })
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Impossible de lancer la sauvegarde pour le moment.')
    },
  })

  const toggleSection = (key: string) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }))
  }

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['operational-workspace', user?.id],
    queryFn: async () => {
      const payload = (await api.get<{ data: Workspace }>('/workspace/today')).data.data
      if (!payload || !Array.isArray(payload.tasks) || !Array.isArray(payload.requests)) {
        throw new Error('Réponse du suivi indisponible.')
      }
      return payload
    },
    refetchInterval: 60000,
    enabled: !!user
  })

  if (data && !data.staff && data.requests.length === 0) return null

  const normalizedRoles = (Array.isArray(user?.roles) ? user.roles : [])
    .map((r: any) => (typeof r === 'string' ? r : r?.name))
    .filter(Boolean)
    .map((r) => String(r).toLowerCase())

  const isScolariteRole = normalizedRoles.some((r) => r.includes('scolarite'))
  const showDetailedRequestsList = !data?.staff || isScolariteRole

  const getTaskStyle = (label: string) => {
    const l = label.toLowerCase()
    if (l.includes('délai') || l.includes('retard')) {
      return {
        icon: AlertTriangle,
        border: 'border-border border-t-[3px] border-t-[#A31F24] hover:border-[#A31F24]/60',
        iconBg: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376]',
        textColor: 'text-[#A31F24] dark:text-[#E57376]',
      }
    }
    if (l.includes('traiter') || l.includes('attente') || l.includes('demande')) {
      return {
        icon: Inbox,
        border: 'border-border border-t-[3px] border-t-[#C88A1B] hover:border-[#C88A1B]/60',
        iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]',
        textColor: 'text-[#9A670E] dark:text-[#DFA642]',
      }
    }
    return {
      icon: Bell,
      border: 'border-border border-t-[3px] border-t-[#133A72] hover:border-primary/60',
      iconBg: 'bg-primary/10 text-primary',
      textColor: 'text-primary',
    }
  }

  return (
    <section
      aria-label="Mon travail à suivre"
      className="rounded-2xl border border-border bg-card erp-surface p-5 sm:p-6 mb-6 space-y-5"
    >
      {/* ── Top Header ─────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-[#DFA642]">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h2
              className="text-base sm:text-[17px] font-bold text-foreground flex items-center gap-2"
              style={{ fontFamily: 'var(--font-academic)' }}
            >
              <span>{data && !data.staff ? 'Suivi de mes demandes' : 'Mon travail à suivre'}</span>
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.06em] bg-primary/8 text-primary border border-primary/20">
                Espace Opérationnel
              </span>
            </h2>
            <p className="text-xs text-muted-foreground font-medium">
              Demandes, échéances et alertes administratives de votre espace.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-border bg-muted/40 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
        >
          <RefreshCw className={cn("w-3.5 h-3.5 text-primary", isPending && "animate-spin")} />
          <span>Actualiser les tâches</span>
        </button>
      </div>

      {isPending && (
        <div className="flex items-center justify-center p-8 text-xs font-semibold text-muted-foreground">
          <RefreshCw className="w-4 h-4 mr-2 animate-spin text-primary" />
          <span>Chargement des tâches opérationnelles…</span>
        </div>
      )}

      {isError && (
        <div className="flex items-center gap-3 p-4 rounded-xl border border-destructive/25 bg-destructive/8 text-destructive text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Le suivi est momentanément indisponible. Cliquez sur « Actualiser les tâches ».</span>
        </div>
      )}

      {data && (
        <>
          {/* ── Task Metric Cards ──────────────────────────────────── */}
          {data.staff && (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {data.tasks.map(task => {
                const style = getTaskStyle(task.label)
                const Icon = style.icon
                return (
                  <Link
                    key={task.label}
                    to={task.url}
                    className={cn(
                      "group relative overflow-hidden rounded-xl border bg-muted/25 hover:bg-card p-4 transition-colors",
                      style.border
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-muted-foreground block truncate">
                          {task.label}
                        </span>
                        <div className="flex items-baseline gap-2">
                          <strong className={cn("text-2xl sm:text-3xl font-bold tracking-tight tabular-nums", style.textColor)}>
                            {task.count}
                          </strong>
                          {task.count > 0 && (
                            <span className="text-[11px] font-medium text-muted-foreground">
                              à vérifier
                            </span>
                          )}
                        </div>
                      </div>
                      <div className={cn("p-2 rounded-lg shrink-0", style.iconBg)}>
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-primary">
                      <span>Accéder au traitement</span>
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}

          {/* ── Collapsible Sections ───────────────────────────────── */}
          <div className="space-y-3 pt-2">
            {/* Section 1: Demandes prioritaires (Scolarité / Chef Scolarité & Étudiants uniquement — Direction garde la vue KPI) */}
            {showDetailedRequestsList && data.requests.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
                <button
                  type="button"
                  onClick={() => toggleSection('requests')}
                  className="w-full flex items-center justify-between p-4.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
                      <Inbox className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Suivi des demandes
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
                      {data.requests.length} prioritaires
                    </span>
                  </div>
                  <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200", openSections.requests && "rotate-180")} />
                </button>

                {openSections.requests && (() => {
                  const rq = requestSearch.trim().toLowerCase()
                  const filteredReqs = data.requests.filter(row => {
                    if (requestFilter === 'pending' && !['pending', 'processing'].includes(row.status)) return false
                    if (requestFilter === 'overdue' && !row.overdue) return false
                    if (requestFilter === 'unassigned' && row.assigned_to) return false
                    if (rq) {
                      const hay = `${row.id} ${row.person} ${row.label} ${row.status}`.toLowerCase()
                      if (!hay.includes(rq)) return false
                    }
                    return true
                  })
                  return (
                  <div className="p-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { key: 'all', label: `Toutes (${data.requests.length})` },
                          { key: 'pending', label: `En attente (${data.requests.filter(r => ['pending', 'processing'].includes(r.status)).length})` },
                          { key: 'unassigned', label: `Non affectées (${data.requests.filter(r => !r.assigned_to).length})` },
                          { key: 'overdue', label: `En retard (${data.requests.filter(r => r.overdue).length})` },
                        ].map(pill => (
                          <button
                            key={pill.key}
                            type="button"
                            onClick={() => setRequestFilter(pill.key as any)}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer",
                              requestFilter === pill.key
                                ? "bg-[#1a3673] text-white shadow-2xs"
                                : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                            )}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                        <div className="relative flex-1 sm:w-52">
                          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Filtrer étudiant, doc..."
                            value={requestSearch}
                            onChange={e => setRequestSearch(e.target.value)}
                            className="w-full h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:border-primary"
                          />
                          {requestSearch && (
                            <button type="button" onClick={() => setRequestSearch('')} className="absolute right-2 top-2 text-slate-400 cursor-pointer">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <Link
                          to="/admin/guichet"
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 text-[#1a3673] dark:text-blue-300 text-[11px] font-bold whitespace-nowrap"
                        >
                          <span>Guichet</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>

                    <div className="max-h-[460px] overflow-y-auto space-y-3 pr-1">
                    {filteredReqs.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        Aucune demande ne correspond à ce filtre.
                      </div>
                    ) : filteredReqs.map(row => (
                      data.staff && ['pending', 'processing'].includes(row.status) ? (
                        <FollowupForm key={`${row.id}:${row.revision}`} row={row} agents={data.agents || []} />
                      ) : (
                        <div
                          key={row.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3 text-xs font-medium"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">#{row.id}</span>
                            <span className="text-slate-700 dark:text-slate-200 font-semibold">{row.person}</span>
                            <span className="text-slate-500">· {row.label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                              {formatStatusLabel(row.status)}
                            </span>
                            {row.due_at && (
                              <span className="text-slate-500 text-[11px]">
                                Échéance : {new Date(row.due_at).toLocaleString('fr-FR')}
                              </span>
                            )}
                            {row.overdue && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                En retard
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    ))}
                    </div>
                  </div>
                  )
                })()}
              </div>
            )}

            {/* Section 2: Qualité des données */}
            {data.quality && (() => {
              const qualityIssuesTotal =
                (data.quality.duplicate_cne_groups || 0) +
                (data.quality.missing_cne || 0) +
                (data.quality.registrations_without_group || 0) +
                (data.quality.modules_without_assignment || 0)
              const allClean = qualityIssuesTotal === 0
              const qualityItems = [
                { count: data.quality.duplicate_cne_groups, label: 'groupes de CNE potentiellement dupliqués' },
                { count: data.quality.missing_cne, label: 'profils sans CNE' },
                { count: data.quality.registrations_without_group, label: 'inscriptions validées sans groupe' },
                { count: data.quality.modules_without_assignment, label: 'modules sans affectation annuelle' },
              ]
              return (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
                <button
                  type="button"
                  onClick={() => toggleSection('quality')}
                  className="w-full flex items-center justify-between p-4.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg",
                      allClean
                        ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400"
                    )}>
                      {allClean ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                    </div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Qualité des données
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      · {data.quality.academic_year || 'Aucune année courante'}
                    </span>
                    {allClean ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                        <Sparkles className="w-2.5 h-2.5" /> 100% Conforme
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        {qualityIssuesTotal} à vérifier
                      </span>
                    )}
                  </div>
                  <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200", openSections.quality && "rotate-180")} />
                </button>

                {openSections.quality && (
                  <div className="p-4.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-3.5">
                    <div className="grid gap-2.5 sm:grid-cols-2 text-xs font-medium">
                      {qualityItems.map((item, idx) => {
                        const isOk = item.count === 0
                        return (
                          <div
                            key={idx}
                            className={cn(
                              "flex items-center gap-2.5 p-3 rounded-xl border",
                              isOk
                                ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200"
                                : "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/50 text-amber-900 dark:text-amber-200"
                            )}
                          >
                            {isOk ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                            )}
                            <span>
                              <strong className="font-mono">{item.count ?? 'Non calculable'}</strong> {item.label}
                            </span>
                          </div>
                        )
                      })}
                    </div>

                    {Boolean(data.quality.missing_cne_ids?.length) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-bold text-slate-500 mr-1">Dossiers sans CNE :</span>
                        {data.quality.missing_cne_ids?.map(id => (
                          <Link
                            key={id}
                            to={`/students/${id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800 hover:bg-amber-100 transition-colors"
                          >
                            <span>Dossier #{id}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <Link
                        to="/students"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Vérifier les dossiers étudiants</span>
                      </Link>
                      <span className="text-[11px] text-slate-400 italic">
                        Détection d'aide uniquement. Vérifier le dossier avant toute modification.
                      </span>
                    </div>
                  </div>
                )}
              </div>
              )
            })()}

            {/* Section 3: Sauvegarde et restauration */}
            {data.staff && (() => {
              const hasBackup = Boolean(data.backup?.created_at && !data.backup?.error)
              const sizeLabel = formatBytes(data.backup?.bytes)
              return (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
                <button
                  type="button"
                  onClick={() => toggleSection('backup')}
                  className="w-full flex items-center justify-between p-4.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg",
                      hasBackup
                        ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400"
                    )}>
                      <Database className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Sauvegarde et restauration
                    </span>
                    {hasBackup ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                        <ShieldCheck className="w-3 h-3" /> Système sécurisé
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        Sauvegarde recommandée
                      </span>
                    )}
                  </div>
                  <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200", openSections.backup && "rotate-180")} />
                </button>

                {openSections.backup && (
                  <div className="p-4.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs font-medium text-slate-600 dark:text-slate-300 space-y-3">
                    {data.backup?.error ? (
                      <div className="p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
                        {data.backup.error}
                      </div>
                    ) : data.backup?.created_at ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800">
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>
                            Dernière archive : <strong>{new Date(data.backup.created_at).toLocaleString('fr-FR')}</strong>
                            {sizeLabel ? ` (${sizeLabel})` : ''}
                            {data.backup.restore_verified ? ' · Restauration certifiée sur base isolée' : ' · Archive compressée disponible'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Aucune archive récente détectée dans le stockage sécurisé.</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={triggerBackupMutation.isPending}
                        onClick={() => triggerBackupMutation.mutate()}
                        className="inline-flex items-center gap-2 h-8 px-3.5 rounded-lg bg-[#1a3673] hover:bg-[#132957] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer shadow-2xs"
                      >
                        {triggerBackupMutation.isPending ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <HardDriveDownload className="w-3.5 h-3.5 text-[#DFA642]" />
                        )}
                        <span>
                          {triggerBackupMutation.isPending ? 'Sauvegarde en cours…' : 'Lancer une sauvegarde maintenant'}
                        </span>
                      </button>
                      <span className="text-[11px] text-slate-400">
                        Archive compressée avec rotation automatique (14 dernières sauvegardes)
                      </span>
                    </div>
                  </div>
                )}
              </div>
              )
            })()}

            {/* Section 4: Centre de suivi des notifications */}
            {data.staff && (() => {
              const allNotifs = data.notification_activity || []
              const readCount = allNotifs.filter(n => Boolean(n.read_at)).length
              const readRate = allNotifs.length > 0 ? Math.round((readCount / allNotifs.length) * 100) : 100
              const categoryCounts: Record<NotifCategory, number> = {
                notes: 0,
                documents: 0,
                absences: 0,
                clubs: 0,
                autres: 0,
              }
              allNotifs.forEach(n => {
                categoryCounts[classifyNotificationCategory(n.data?.title)] += 1
              })
              return (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
                <button
                  type="button"
                  onClick={() => toggleSection('notifications')}
                  className="w-full flex items-center justify-between p-4.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                      <Bell className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Centre de suivi des notifications
                    </span>
                    {allNotifs.length > 0 && (
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-bold",
                        readRate >= 60
                          ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300"
                          : "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300"
                      )}>
                        Taux de lecture : {readRate}% ({readCount}/{allNotifs.length})
                      </span>
                    )}
                  </div>
                  <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform duration-200", openSections.notifications && "rotate-180")} />
                </button>

                {openSections.notifications && (() => {
                  const nq = notifSearch.trim().toLowerCase()
                  const filteredNotifs = allNotifs.filter(row => {
                    if (notifFilter === 'unread' && row.read_at) return false
                    if (notifFilter === 'read' && !row.read_at) return false
                    if (notifCategory !== 'all' && classifyNotificationCategory(row.data?.title) !== notifCategory) return false
                    if (nq) {
                      const hay = `${row.recipient_name || ''} ${row.notifiable_id} ${row.data?.title || ''}`.toLowerCase()
                      if (!hay.includes(nq)) return false
                    }
                    return true
                  })
                  const activeCategories = (Object.keys(categoryCounts) as NotifCategory[]).filter(k => categoryCounts[k] > 0)
                  return (
                  <div className="p-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                    {/* Synthèse par catégorie */}
                    {activeCategories.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800/80">
                        <span className="text-[11px] font-bold text-slate-500 mr-1">Catégories :</span>
                        <button
                          type="button"
                          onClick={() => setNotifCategory('all')}
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer",
                            notifCategory === 'all'
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          )}
                        >
                          Toutes ({allNotifs.length})
                        </button>
                        {activeCategories.map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setNotifCategory(notifCategory === cat ? 'all' : cat)}
                            className={cn(
                              "px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer",
                              notifCategory === cat
                                ? "bg-indigo-600 text-white"
                                : "bg-indigo-50/70 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300"
                            )}
                          >
                            {NOTIF_CATEGORY_LABELS[cat]} ({categoryCounts[cat]})
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {[
                          { key: 'all', label: `Toutes (${allNotifs.length})` },
                          { key: 'unread', label: `Non lues (${allNotifs.length - readCount})` },
                          { key: 'read', label: `Lues (${readCount})` },
                        ].map(pill => (
                          <button
                            key={pill.key}
                            type="button"
                            onClick={() => setNotifFilter(pill.key as any)}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer",
                              notifFilter === pill.key
                                ? "bg-[#1a3673] text-white shadow-2xs"
                                : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                            )}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                      <div className="relative flex-1 sm:flex-initial sm:w-56">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Rechercher destinataire, sujet..."
                          value={notifSearch}
                          onChange={e => setNotifSearch(e.target.value)}
                          className="w-full h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:border-primary"
                        />
                        {notifSearch && (
                          <button type="button" onClick={() => setNotifSearch('')} className="absolute right-2 top-2 text-slate-400 cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                      {filteredNotifs.length === 0 ? (
                        <div className="py-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                          Aucune notification correspondante.
                        </div>
                      ) : filteredNotifs.map(row => (
                        <div
                          key={row.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs hover:border-indigo-300 dark:hover:border-indigo-800 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {row.recipient_name ? cleanUtf8Text(row.recipient_name) : `Compte #${row.notifiable_id}`}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-600 dark:text-slate-300 truncate">
                                {cleanUtf8Text(row.data?.title || 'Notification système')}
                              </span>
                            </div>
                            {row.created_at && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {new Date(row.created_at).toLocaleString('fr-FR')}
                              </span>
                            )}
                          </div>
                          <span className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0",
                            row.read_at
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                              : "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                          )}>
                            {row.read_at ? 'Lu' : 'Non lu'}
                          </span>
                        </div>
                      ))}
                    </div>

                    {Boolean(data.requests.filter(row => row.email_state === 'failed').length) && (
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {data.requests
                          .filter(row => row.email_state === 'failed')
                          .map(row => <RetryDocumentEmail key={row.id} id={row.id} />)}
                      </div>
                    )}

                    <div className="pt-1 flex items-center justify-between flex-wrap gap-2">
                      <Link
                        to="/admin/guichet"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1a3673] dark:text-blue-400 hover:underline"
                      >
                        <FileCheck className="w-3.5 h-3.5" />
                        <span>Traiter les demandes et leurs envois au Guichet Unique</span>
                      </Link>
                      <span className="text-[11px] text-slate-400">30 dernières notifications portail</span>
                    </div>
                  </div>
                  )
                })()}
              </div>
              )
            })()}
          </div>
        </>
      )}
    </section>
  )
}
