import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Ban, CheckCircle2, FileSignature, Plus, ShieldCheck } from 'lucide-react'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'
import { cn } from '@shared/lib/utils'

interface DelegationRecord {
  id: string
  delegator_name: string
  delegator_title: string
  delegate_user_id: number
  delegate_name: string
  delegate_title: string
  scope: string
  starts_at: string
  ends_at: string
  reason: string
  status: string
  effective_status: 'active' | 'scheduled' | 'expired' | 'revoked'
}

interface StaffOption {
  id: number
  name: string
  email: string
  roles: string[]
}

interface DelegationsResponse {
  success: boolean
  data: DelegationRecord[]
  active_signatory: {
    is_delegated: boolean
    signatory_title: string
    signatory_name: string
    delegation_note: string | null
  }
  eligible_staff: StaffOption[]
}

const SCOPE_LABELS: Record<string, string> = {
  all: 'Tous les actes & PDF',
  pv_deliberation: 'PV & Délibérations',
  documents_guichet: 'Attestations & Guichet',
  internships: 'Conventions de Stage',
  exams: 'Examens & Convocations',
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  scheduled: { label: 'Programmée', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
  expired: { label: 'Expirée', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  revoked: { label: 'Révoquée', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
}

const fieldCls =
  'mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

export default function DelegationsPanel() {
  const qc = useQueryClient()
  const today = new Date().toISOString().slice(0, 10)
  const [delegateUserId, setDelegateUserId] = useState('')
  const [delegateTitle, setDelegateTitle] = useState('Le Directeur Adjoint')
  const [delegatorTitle, setDelegatorTitle] = useState('Le Directeur')
  const [scope, setScope] = useState('all')
  const [startsAt, setStartsAt] = useState(today)
  const [endsAt, setEndsAt] = useState(today)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['admin-delegations'],
    queryFn: () => api.get<DelegationsResponse>('/admin/delegations').then((r) => r.data),
  })

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!delegateUserId) {
      toast.error('Veuillez sélectionner un suppléant habilité.')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/admin/delegations', {
        delegate_user_id: Number(delegateUserId),
        delegate_title: delegateTitle,
        delegator_title: delegatorTitle,
        scope,
        starts_at: startsAt,
        ends_at: endsAt,
        reason,
      })
      toast.success('Délégation de signature créée et active.')
      setReason('')
      void qc.invalidateQueries({ queryKey: ['admin-delegations'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Impossible de créer la délégation.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRevoke(id: string) {
    setRevokingId(id)
    try {
      await api.post(`/admin/delegations/${id}/revoke`)
      toast.success('Délégation révoquée immédiatement.')
      void qc.invalidateQueries({ queryKey: ['admin-delegations'] })
    } catch {
      toast.error('Erreur lors de la révocation.')
    } finally {
      setRevokingId(null)
    }
  }

  const active = query.data?.active_signatory

  return (
    <div className="space-y-6">
      {/* Live Active Signatory Preview */}
      <div
        className={cn(
          'flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between',
          active?.is_delegated
            ? 'border-amber-300 bg-amber-50/80 text-amber-950'
            : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
        )}
      >
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              active?.is_delegated ? 'bg-amber-200 text-amber-900' : 'bg-emerald-200 text-emerald-900'
            )}
          >
            {active?.is_delegated ? <FileSignature className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider opacity-80">
              {active?.is_delegated ? 'Signataire intérimaire actif sur les PDF' : 'Signataire officiel par défaut'}
            </p>
            <p className="mt-0.5 text-base font-bold">{active?.signatory_title ?? '—'}</p>
            {active?.signatory_name && <p className="text-sm font-medium">{active.signatory_name}</p>}
            {active?.delegation_note && <p className="mt-0.5 text-xs italic opacity-80">{active.delegation_note}</p>}
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold shadow-sm">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          Expiration automatique
        </span>
      </div>

      {/* Create Form */}
      <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
          <Plus className="h-4 w-4 text-primary" />
          Nouvelle délégation temporaire (Congé / Mission)
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium">
            Suppléant habilité
            <select
              className={fieldCls}
              value={delegateUserId}
              onChange={(e) => setDelegateUserId(e.target.value)}
              required
            >
              <option value="">-- Sélectionner --</option>
              {(query.data?.eligible_staff ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.roles[0] ?? 'staff'})
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Qualité du délégant
            <input
              type="text"
              className={fieldCls}
              value={delegatorTitle}
              onChange={(e) => setDelegatorTitle(e.target.value)}
              required
            />
          </label>
          <label className="text-sm font-medium">
            Qualité du suppléant
            <input
              type="text"
              className={fieldCls}
              value={delegateTitle}
              onChange={(e) => setDelegateTitle(e.target.value)}
              required
            />
          </label>
          <label className="text-sm font-medium">
            Périmètre de signature
            <select className={fieldCls} value={scope} onChange={(e) => setScope(e.target.value)}>
              {Object.entries(SCOPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Date de début
            <input
              type="date"
              className={fieldCls}
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              required
            />
          </label>
          <label className="text-sm font-medium">
            Date de fin (auto-expiration)
            <input
              type="date"
              className={fieldCls}
              value={endsAt}
              min={startsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              required
            />
          </label>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-sm font-medium">
            Motif (Mission officielle, congé, séminaire...)
            <input
              type="text"
              className={fieldCls}
              placeholder="Ex. : Mission ministérielle à Rabat"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <Button type="submit" isLoading={submitting}>
            Activer la délégation
          </Button>
        </div>
      </form>

      {/* Delegations History Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-3.5">
          <h3 className="text-sm font-bold text-foreground">
            Historique & délégations enregistrées ({query.data?.data.length ?? 0})
          </h3>
        </div>
        {query.isPending ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Chargement...</p>
        ) : (query.data?.data.length ?? 0) === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Aucune délégation enregistrée. Le Directeur signe actuellement tous les documents.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Suppléant</th>
                  <th className="px-4 py-3">Périmètre</th>
                  <th className="px-4 py-3">Période</th>
                  <th className="px-4 py-3">Motif</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {query.data?.data.map((d) => {
                  const badge = STATUS_BADGE[d.effective_status] ?? STATUS_BADGE.expired
                  return (
                    <tr key={d.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">{d.delegate_name}</p>
                        <p className="text-xs text-muted-foreground">{d.delegate_title}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">{SCOPE_LABELS[d.scope] ?? d.scope}</td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {d.starts_at} → {d.ends_at}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{d.reason || '—'}</td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold', badge.cls)}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {(d.effective_status === 'active' || d.effective_status === 'scheduled') && (
                          <Button
                            variant="outline"
                            size="sm"
                            leadingIcon={<Ban className="h-3.5 w-3.5 text-rose-600" />}
                            isLoading={revokingId === d.id}
                            onClick={() => handleRevoke(d.id)}
                          >
                            Révoquer
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
