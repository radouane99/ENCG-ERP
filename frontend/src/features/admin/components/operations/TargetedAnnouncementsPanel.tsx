import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Download, Eye, Megaphone, Plus, Trash2, X } from 'lucide-react'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'
import { cn } from '@shared/lib/utils'

interface AnnouncementRow {
  id: string
  title: string
  body: string
  priority: 'info' | 'warning' | 'urgent'
  audience_type: string
  require_acknowledgment: boolean
  expires_at: string | null
  is_expired: boolean
  created_at: string
  target_count: number
  acknowledged_count: number
  unread_count: number
  read_rate_percent: number
}

interface AnnouncementsResponse {
  success: boolean
  data: AnnouncementRow[]
  options: {
    filieres: Array<{ id: number; code: string; name: string }>
    groups: Array<{ id: number; name: string; filiere_id: number }>
    roles: string[]
  }
}

interface TrackingResponse {
  success: boolean
  data: {
    announcement: { id: string; title: string; target_count: number; acknowledged_count: number; unread_count: number }
    read_users: Array<{ id: number; name: string; email: string; cne: string; acknowledged_at: string | null }>
    unread_users: Array<{ id: number; name: string; email: string; cne: string }>
  }
}

const fieldCls =
  'mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

export default function TargetedAnnouncementsPanel() {
  const qc = useQueryClient()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [priority, setPriority] = useState<'info' | 'warning' | 'urgent'>('info')
  const [audienceType, setAudienceType] = useState('all_students')
  const [filiereId, setFiliereId] = useState('')
  const [groupId, setGroupId] = useState('')
  const [semesterNumber, setSemesterNumber] = useState('1')
  const [roleName, setRoleName] = useState('vacataire')
  const [expiresAt, setExpiresAt] = useState('')
  const [requireAck, setRequireAck] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [trackingId, setTrackingId] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['admin-targeted-announcements'],
    queryFn: () => api.get<AnnouncementsResponse>('/admin/targeted-announcements').then((r) => r.data),
  })

  const trackingQuery = useQuery({
    queryKey: ['admin-announcement-tracking', trackingId],
    queryFn: () =>
      api.get<TrackingResponse>(`/admin/targeted-announcements/${trackingId}/tracking`).then((r) => r.data.data),
    enabled: Boolean(trackingId),
  })

  async function handlePublish(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      await api.post('/admin/targeted-announcements', {
        title,
        body,
        priority,
        audience_type: audienceType,
        filiere_id: audienceType === 'filiere' && filiereId ? Number(filiereId) : null,
        group_id: audienceType === 'group' && groupId ? Number(groupId) : null,
        semester_number: audienceType === 'semester' ? Number(semesterNumber) : null,
        role_name: audienceType === 'role' ? roleName : null,
        expires_at: expiresAt || null,
        require_acknowledgment: requireAck,
      })
      toast.success('Annonce officielle publiée avec succès.')
      setTitle('')
      setBody('')
      void qc.invalidateQueries({ queryKey: ['admin-targeted-announcements'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Erreur lors de la publication.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.delete(`/admin/targeted-announcements/${id}`)
      toast.success('Annonce supprimée.')
      void qc.invalidateQueries({ queryKey: ['admin-targeted-announcements'] })
    } catch {
      toast.error('Impossible de supprimer cette annonce.')
    }
  }

  async function handleExportCsv(id: string) {
    try {
      const res = await api.get(`/admin/targeted-announcements/${id}/export-unread-csv`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `non-lus-${id.slice(0, 8)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Export CSV impossible.')
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handlePublish} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
          <Plus className="h-4 w-4 text-primary" />
          Publier une annonce officielle ciblée
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium sm:col-span-2">
            Titre officiel
            <input
              type="text"
              className={fieldCls}
              required
              placeholder="Ex. : Report exceptionnel du TD de Fiscalité — G2.1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="text-sm font-medium">
            Priorité
            <select
              className={fieldCls}
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'info' | 'warning' | 'urgent')}
            >
              <option value="info">Information</option>
              <option value="warning">Important</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Public ciblé
            <select
              className={fieldCls}
              value={audienceType}
              onChange={(e) => setAudienceType(e.target.value)}
            >
              <option value="all_students">Tous les étudiants</option>
              <option value="filiere">Une filière précise</option>
              <option value="group">Un groupe / sous-groupe</option>
              <option value="semester">Un semestre (S1–S10)</option>
              <option value="role">Un rôle (ex. vacataire, professor)</option>
            </select>
          </label>

          {audienceType === 'filiere' && (
            <label className="text-sm font-medium">
              Filière
              <select className={fieldCls} required value={filiereId} onChange={(e) => setFiliereId(e.target.value)}>
                <option value="">-- Choisir --</option>
                {(query.data?.options.filieres ?? []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {audienceType === 'group' && (
            <label className="text-sm font-medium">
              Groupe
              <select className={fieldCls} required value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                <option value="">-- Choisir --</option>
                {(query.data?.options.groups ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {audienceType === 'semester' && (
            <label className="text-sm font-medium">
              Semestre
              <select
                className={fieldCls}
                value={semesterNumber}
                onChange={(e) => setSemesterNumber(e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                  <option key={s} value={s}>
                    Semestre S{s}
                  </option>
                ))}
              </select>
            </label>
          )}
          {audienceType === 'role' && (
            <label className="text-sm font-medium">
              Rôle ciblé
              <select className={fieldCls} value={roleName} onChange={(e) => setRoleName(e.target.value)}>
                {(query.data?.options.roles ?? ['vacataire', 'professor', 'student']).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-sm font-medium">
            Date d’expiration (optionnel)
            <input
              type="date"
              className={fieldCls}
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </label>
        </div>

        <label className="mt-4 block text-sm font-medium">
          Contenu du message
          <textarea
            rows={4}
            required
            className={fieldCls}
            placeholder="Rédigez la note officielle à diffuser..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border accent-primary"
              checked={requireAck}
              onChange={(e) => setRequireAck(e.target.checked)}
            />
            Exiger un accusé de lecture (« J’ai pris connaissance »)
          </label>
          <Button type="submit" isLoading={submitting} leadingIcon={<Megaphone className="h-4 w-4" />}>
            Diffuser l’annonce
          </Button>
        </div>
      </form>

      {/* Active Announcements */}
      <div className="space-y-3">
        {(query.data?.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
            Aucune annonce ciblée publiée pour le moment.
          </div>
        ) : (
          query.data?.data.map((row) => (
            <div key={row.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-bold uppercase',
                        row.priority === 'urgent'
                          ? 'bg-rose-100 text-rose-800'
                          : row.priority === 'warning'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                      )}
                    >
                      {row.priority}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                      Cible : {row.audience_type}
                    </span>
                    {row.is_expired && (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        Expirée
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2 text-base font-bold text-foreground">{row.title}</h4>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{row.body}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    leadingIcon={<Eye className="h-3.5 w-3.5" />}
                    onClick={() => setTrackingId(row.id)}
                  >
                    Suivi ({row.acknowledged_count}/{row.target_count})
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leadingIcon={<Download className="h-3.5 w-3.5" />}
                    onClick={() => handleExportCsv(row.id)}
                  >
                    CSV Non-lus
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(row.id)}
                    aria-label="Supprimer"
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-emerald-700">{row.acknowledged_count} lu(s)</span>
                  <span className="text-amber-700">
                    {row.unread_count} non lu(s) ({row.read_rate_percent}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${row.read_rate_percent}%` }}
                  />
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Tracking Modal */}
      {trackingId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="text-lg font-bold text-foreground">Suivi des accusés de lecture</h3>
                <p className="text-xs text-muted-foreground">{trackingQuery.data?.announcement.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setTrackingId(null)}
                className="rounded-lg p-1.5 hover:bg-muted"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {trackingQuery.isPending ? (
              <p className="p-8 text-center text-sm text-muted-foreground">Chargement...</p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                  <h4 className="text-xs font-bold uppercase text-amber-900">
                    Non lus ({trackingQuery.data?.unread_users.length ?? 0})
                  </h4>
                  <ul className="mt-2 max-h-60 space-y-1.5 overflow-y-auto text-xs">
                    {trackingQuery.data?.unread_users.map((u) => (
                      <li key={u.id} className="rounded-lg bg-white p-2 shadow-sm">
                        <p className="font-semibold text-foreground">{u.name}</p>
                        <p className="text-muted-foreground">{u.cne || u.email}</p>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <h4 className="text-xs font-bold uppercase text-emerald-900">
                    Accusés reçus ({trackingQuery.data?.read_users.length ?? 0})
                  </h4>
                  <ul className="mt-2 max-h-60 space-y-1.5 overflow-y-auto text-xs">
                    {trackingQuery.data?.read_users.map((u) => (
                      <li key={u.id} className="rounded-lg bg-white p-2 shadow-sm">
                        <p className="font-semibold text-foreground">{u.name}</p>
                        <p className="text-muted-foreground">{u.cne || u.email}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
