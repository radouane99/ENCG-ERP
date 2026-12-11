import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Clock,
  FileOutput,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '@shared/lib/api'
import { openAuthenticatedUrl } from '@shared/lib/documentAccess'
import { ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'

interface WithdrawalRecord {
  id: number
  type: 'provisional' | 'definitive'
  document_type: 'bac_original' | 'full_dossier' | 'diploma' | 'transcript'
  reason: string
  cnie_number: string | null
  receipt_reference: string
  withdrawn_at: string
  expected_return_at: string | null
  returned_at: string | null
  status: 'out' | 'returned' | 'definitive'
  notes: string | null
  student?: {
    id: number
    cne: string
    cin: string | null
    first_name: string
    last_name: string
  }
  processor?: {
    id: number
    name: string
  }
}

const DOC_LABELS: Record<WithdrawalRecord['document_type'], string> = {
  bac_original: 'Original du Baccalauréat',
  full_dossier: 'Dossier physique complet',
  diploma: 'Diplôme / Attestation originale',
  transcript: 'Relevé / Pièce originale',
}

export default function AdminDossierWithdrawalsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'out' | 'returned' | 'definitive'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    student_cne: '',
    type: 'provisional' as 'provisional' | 'definitive',
    document_type: 'bac_original' as WithdrawalRecord['document_type'],
    reason: '',
    cnie_number: '',
    withdrawn_at: new Date().toISOString().slice(0, 10),
    expected_return_at: '',
    notes: '',
  })

  const { data, isLoading } = useQuery<{
    data: WithdrawalRecord[]
    stats: { total: number; out: number; returned: number; definitive: number }
  }>({
    queryKey: ['admin-dossier-withdrawals', search, statusFilter],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (search.trim()) params.search = search.trim()
      if (statusFilter !== 'all') params.status = statusFilter
      return (await api.get('/admin/dossier-withdrawals', { params })).data
    },
    refetchOnWindowFocus: false,
  })

  const createMutation = useMutation({
    mutationFn: async () => (await api.post('/admin/dossier-withdrawals', form)).data,
    onSuccess: (res) => {
      toast.success(res.message || 'Retrait enregistré.')
      setModalOpen(false)
      setForm({
        student_cne: '',
        type: 'provisional',
        document_type: 'bac_original',
        reason: '',
        cnie_number: '',
        withdrawn_at: new Date().toISOString().slice(0, 10),
        expected_return_at: '',
        notes: '',
      })
      queryClient.invalidateQueries({ queryKey: ['admin-dossier-withdrawals'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’enregistrer le retrait.')
    },
  })

  const returnMutation = useMutation({
    mutationFn: async (id: number) => (await api.patch(`/admin/dossier-withdrawals/${id}/return`)).data,
    onSuccess: () => {
      toast.success('Restitution du dossier enregistrée.')
      queryClient.invalidateQueries({ queryKey: ['admin-dossier-withdrawals'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erreur lors de la restitution.')
    },
  })

  const records = data?.data || []
  const stats = data?.stats || { total: 0, out: 0, returned: 0, definitive: 0 }

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto pb-20">
      {/* Institutional Banner */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0 text-white">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />
        <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#DFA642] shrink-0">
              <FileOutput className="w-7 h-7" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#DFA642]">
                Service de la Scolarité · ENCG Fès
              </p>
              <h1 className="erp-page-title text-white mt-0.5">Retrait de Dossiers Étudiants &amp; Baccalauréat</h1>
              <p className="text-xs sm:text-sm text-blue-100/85 mt-1">
                Suivi traçable des retraits provisoires et définitifs de l’original du Baccalauréat avec décharge PDF signée.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#DFA642] hover:bg-[#e5b359] px-5 py-3 text-xs font-bold text-[#0B1F3F] transition-colors cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Nouveau retrait de dossier</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs font-semibold text-muted-foreground">Total mouvements</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 border-t-[3px] border-t-[#C88A1B]">
          <div className="text-xs font-semibold text-muted-foreground">Sorties provisoires en cours</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#9A670E] dark:text-[#DFA642]">
            {stats.out}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 border-t-[3px] border-t-[#2A7B76]">
          <div className="text-xs font-semibold text-muted-foreground">Dossiers restitués</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#1F615D] dark:text-[#66C7C1]">
            {stats.returned}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 border-t-[3px] border-t-[#A31F24]">
          <div className="text-xs font-semibold text-muted-foreground">Retraits définitifs</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#A31F24] dark:text-red-400">
            {stats.definitive}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par CNE, CNIE, nom ou référence RET-..."
            className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', 'Tous'],
              ['out', 'En cours de sortie'],
              ['returned', 'Restitués'],
              ['definitive', 'Définitifs'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === key
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted/40 text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Records Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-xs text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
            Chargement des mouvements de dossiers…
          </div>
        ) : records.length === 0 ? (
          <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
            <FileOutput className="h-8 w-8 mx-auto text-muted-foreground/50" />
            <p className="font-semibold text-foreground">Aucun retrait de dossier enregistré</p>
            <p>Cliquez sur « Nouveau retrait de dossier » pour enregistrer une sortie de Baccalauréat ou de dossier physique.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3.5">Référence</th>
                  <th className="px-4 py-3.5">Étudiant</th>
                  <th className="px-4 py-3.5">Pièce &amp; Type</th>
                  <th className="px-4 py-3.5">Motif</th>
                  <th className="px-4 py-3.5">Dates</th>
                  <th className="px-4 py-3.5">Statut</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3.5 font-mono font-bold text-primary">{rec.receipt_reference}</td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-foreground">
                        {rec.student ? `${rec.student.last_name} ${rec.student.first_name}` : '—'}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        CNE {rec.student?.cne || '—'} · CNIE {rec.cnie_number || rec.student?.cin || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-foreground">{DOC_LABELS[rec.document_type]}</div>
                      <span className="text-[10.5px] text-muted-foreground">
                        {rec.type === 'definitive' ? 'Retrait définitif' : 'Retrait provisoire'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 max-w-[220px] truncate" title={rec.reason}>
                      {rec.reason}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-[11px] tabular-nums">
                      <div>Sortie : <strong>{rec.withdrawn_at}</strong></div>
                      {rec.expected_return_at && (
                        <div className="text-muted-foreground">Retour prévu : {rec.expected_return_at}</div>
                      )}
                      {rec.returned_at && (
                        <div className="text-emerald-700 dark:text-emerald-400">Restitué : {rec.returned_at}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {rec.status === 'out' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 border border-amber-500/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">
                          <Clock className="h-3 w-3" /> Sorti (Provisoire)
                        </span>
                      ) : rec.status === 'returned' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Restitué
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#A31F24]/12 border border-[#A31F24]/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#A31F24] dark:text-red-300">
                          <ShieldAlert className="h-3 w-3" /> Définitif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedUrl(`/api/admin/dossier-withdrawals/${rec.id}/receipt-pdf`)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 hover:bg-muted px-2.5 py-1.5 text-[11px] font-semibold text-foreground cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5 text-primary" /> Décharge PDF
                        </button>
                        {rec.status === 'out' && (
                          <button
                            type="button"
                            disabled={returnMutation.isPending}
                            onClick={() => returnMutation.mutate(rec.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#2A7B76] hover:bg-[#1f615d] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Marquer restitué
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Withdrawal Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 space-y-5 shadow-lg">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2 className="text-base font-bold text-foreground">Enregistrer un retrait de dossier</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Génère automatiquement une décharge officielle imprimable et une trace CNDP SHA-256.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                createMutation.mutate()
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="text-xs font-semibold">
                  CNE / CIN / Code Apogée *
                  <input
                    required
                    type="text"
                    value={form.student_cne}
                    onChange={(e) => setForm({ ...form, student_cne: e.target.value.toUpperCase() })}
                    placeholder="Ex. N147102858"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono"
                  />
                </label>

                <label className="text-xs font-semibold">
                  CNIE du signataire (optionnel)
                  <input
                    type="text"
                    value={form.cnie_number}
                    onChange={(e) => setForm({ ...form, cnie_number: e.target.value.toUpperCase() })}
                    placeholder="Ex. CD465665"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="text-xs font-semibold">
                  Nature du retrait *
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as 'provisional' | 'definitive' })}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="provisional">Retrait provisoire (à restituer)</option>
                    <option value="definitive">Retrait définitif (fin d’inscription)</option>
                  </select>
                </label>

                <label className="text-xs font-semibold">
                  Pièce retirée *
                  <select
                    value={form.document_type}
                    onChange={(e) =>
                      setForm({ ...form, document_type: e.target.value as WithdrawalRecord['document_type'] })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="bac_original">Original du Baccalauréat</option>
                    <option value="full_dossier">Dossier physique complet</option>
                    <option value="diploma">Diplôme / Attestation originale</option>
                    <option value="transcript">Relevé / Pièce originale</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-semibold">
                Motif du retrait *
                <input
                  required
                  type="text"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Ex. Légalisation / Demande de visa / Transfert / Diplomation"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="text-xs font-semibold">
                  Date de retrait *
                  <input
                    required
                    type="date"
                    value={form.withdrawn_at}
                    onChange={(e) => setForm({ ...form, withdrawn_at: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  />
                </label>

                {form.type === 'provisional' && (
                  <label className="text-xs font-semibold">
                    Date prévue de restitution
                    <input
                      type="date"
                      min={form.withdrawn_at}
                      value={form.expected_return_at}
                      onChange={(e) => setForm({ ...form, expected_return_at: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                    />
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-border px-4 py-2 text-xs font-semibold hover:bg-muted cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Enregistrer &amp; Générer Référence</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
