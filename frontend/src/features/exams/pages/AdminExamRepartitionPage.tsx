import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRightLeft,
  Building2,
  FileText,
  Loader2,
  Package,
  Search,
  Settings,
  Shuffle,
} from 'lucide-react'
import { toast } from 'sonner'
import { examsApi } from '@shared/api/exams'
import { useAuthStore } from '@stores/authStore'
import { ADMIN_ROLES, userCanAccessRoles } from '@shared/lib/routeAccess'
import { openAuthenticatedUrl } from '@shared/lib/documentAccess'
import api from '@shared/lib/api'
import { cn } from '@shared/lib/utils'

export default function AdminExamRepartitionPage() {
  const { id } = useParams()
  const user = useAuthStore((s) => s.user)
  const isAdmin = userCanAccessRoles(user?.roles, ADMIN_ROLES)
  const examId = Number(id)
  const queryClient = useQueryClient()

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['exam-repartition', examId],
    queryFn: () => examsApi.getExamRepartition(examId),
    enabled: Boolean(examId),
  })

  const [selectedRoomIds, setSelectedRoomIds] = useState<number[]>([])
  const [orderMode, setOrderMode] = useState<'alphabetical' | 'cne' | 'anti_cheat_mixed'>('alphabetical')
  const [strategy, setStrategy] = useState<'balanced' | 'fill_first'>('balanced')
  const [search, setSearch] = useState('')
  const [selectedSeatings, setSelectedSeatings] = useState<Set<number>>(new Set())
  const [bulkTargetRoomId, setBulkTargetRoomId] = useState<string>('')

  useEffect(() => {
    if (!data) return
    if (data.policy?.seating_order_mode) setOrderMode(data.policy.seating_order_mode)
    if (data.policy?.auto_split_strategy) setStrategy(data.policy.auto_split_strategy)
    const activeIds: number[] = (data.allocations || []).map((a: any) => Number(a.room_id)).filter((rid: number) => rid > 0)
    if (activeIds.length > 0) {
      setSelectedRoomIds(activeIds)
    } else if (data.exam?.room_id) {
      setSelectedRoomIds([Number(data.exam.room_id)])
    }
  }, [data])

  const rooms: any[] = useMemo(() => (Array.isArray(data?.rooms) ? data.rooms : []), [data])
  const allocations: any[] = useMemo(() => (Array.isArray(data?.allocations) ? data.allocations : []), [data])
  const exam = data?.exam

  const combinedCapacity = useMemo(() => {
    return rooms
      .filter((r) => selectedRoomIds.includes(Number(r.id)))
      .reduce((sum, r) => sum + Number(r.effective_exam_capacity || 0), 0)
  }, [rooms, selectedRoomIds])

  const totalToSeat = Number(data?.total_seated || 0) + Number(data?.unassigned_count || 0)
  const capacityOk = combinedCapacity >= totalToSeat && selectedRoomIds.length > 0

  const invalidate = async () => {
    setSelectedSeatings(new Set())
    await queryClient.invalidateQueries({ queryKey: ['exam-repartition', examId] })
    await queryClient.invalidateQueries({ queryKey: ['exam-details', String(examId)] })
  }

  const splitMutation = useMutation({
    mutationFn: () => examsApi.splitExamRooms(examId, selectedRoomIds, { order_mode: orderMode, strategy }),
    onSuccess: async (res: any) => {
      toast.success(res?.message || 'Répartition appliquée avec succès.')
      await invalidate()
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’appliquer la répartition.')
    },
  })

  const moveMutation = useMutation({
    mutationFn: (payload: { seating_id: number; target_room_id: number; target_seat_number?: number }) =>
      examsApi.moveStudentSeating(examId, payload),
    onSuccess: async (res: any) => {
      toast.success(res?.message || 'Étudiant déplacé.')
      await invalidate()
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Déplacement refusé.')
    },
  })

  const bulkMoveMutation = useMutation({
    mutationFn: () => examsApi.bulkMoveSeatings(examId, Array.from(selectedSeatings), Number(bulkTargetRoomId)),
    onSuccess: async (res: any) => {
      toast.success(res?.message || 'Transfert groupé effectué.')
      setBulkTargetRoomId('')
      await invalidate()
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Transfert groupé refusé.')
    },
  })

  const toggleRoom = (roomId: number) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((idVal) => idVal !== roomId) : [...prev, roomId]
    )
  }

  const toggleSeating = (seatingId: number) => {
    setSelectedSeatings((prev) => {
      const next = new Set(prev)
      if (next.has(seatingId)) next.delete(seatingId)
      else next.add(seatingId)
      return next
    })
  }

  if (isPending) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Chargement du Studio de Répartition…</p>
      </div>
    )
  }

  if (isError || !exam) {
    return (
      <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-destructive">Épreuve introuvable ou inaccessible.</p>
        <button type="button" onClick={() => void refetch()} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground cursor-pointer">
          Réessayer
        </button>
      </div>
    )
  }

  const queryLower = search.trim().toLowerCase()

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-24">
      {/* Executive Banner */}
      <div className="rounded-2xl border border-blue-900/40 bg-gradient-to-r from-[#0B1F3F] via-[#133A72] to-[#1d4e89] p-6 text-white shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              <Shuffle className="h-3.5 w-3.5" />
              Studio de Répartition Multi-Salles
            </div>
            <h1 className="text-2xl font-black text-white">
              {exam.module_name || 'Épreuve'} {exam.group_name ? `— ${exam.group_name}` : ''}
            </h1>
            <p className="text-xs text-blue-100/85">
              {exam.session_name} · {exam.exam_date} à {exam.start_time} ({exam.duration_minutes} min) · <strong>{totalToSeat}</strong> étudiant(s)
              {exam.is_locked && <span className="ml-2 rounded bg-rose-500/80 px-2 py-0.5 text-[10px] font-bold uppercase">PV Verrouillé</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/exams" className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white">
              <ArrowLeft className="h-3.5 w-3.5" /> Planning
            </Link>
            <Link to={`/admin/exams/${exam.id}/surveillance`} className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white">
              Hub Surveillance
            </Link>
            {isAdmin && (
              <Link to="/admin/exams/settings" className="inline-flex items-center gap-1.5 rounded-xl bg-[#DFA642] hover:bg-[#e8b454] px-3 py-2 text-xs font-bold text-[#0B1F3F]">
                <Settings className="h-3.5 w-3.5" /> Règles générales
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Auto-Repartition Control Bar */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              1. Choisissez les salles, l’ordre et la stratégie
            </h2>
            <p className="text-xs text-muted-foreground">
              Capacité calculée selon votre politique ({data?.policy?.room_capacity_ratio ?? 50}%). Cliquez sur une salle pour l’inclure ou la retirer.
            </p>
          </div>
          <div
            className={cn(
              'rounded-xl border px-3.5 py-2 text-xs font-bold font-mono',
              capacityOk
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
            )}
          >
            Capacité cumulée : {combinedCapacity} / {totalToSeat} étudiants
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {rooms.map((room: any) => {
            const active = selectedRoomIds.includes(Number(room.id))
            const disabled = Boolean(room.is_occupied_on_slot && !active)
            return (
              <button
                key={room.id}
                type="button"
                disabled={exam.is_locked || disabled}
                onClick={() => toggleRoom(Number(room.id))}
                className={cn(
                  'rounded-xl border px-3 py-2 text-left text-xs transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                  active
                    ? 'border-[#0B1F3F] bg-[#0B1F3F] text-white shadow-sm'
                    : 'border-border bg-muted/40 text-foreground hover:bg-muted'
                )}
              >
                <div className="font-bold">{room.name}</div>
                <div className={cn('text-[10px] font-mono', active ? 'text-amber-300' : 'text-muted-foreground')}>
                  {room.effective_exam_capacity} pl. examen{room.is_occupied_on_slot ? ' · Occupée' : ''}
                </div>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Ordre des étudiants</label>
            <select
              value={orderMode}
              onChange={(e) => setOrderMode(e.target.value as any)}
              disabled={exam.is_locked}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
            >
              <option value="alphabetical">Alphabétique (Nom A → Z)</option>
              <option value="cne">Par CNE / Code Massar</option>
              <option value="anti_cheat_mixed">Aléatoire stable (Anti-triche)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Stratégie</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as any)}
              disabled={exam.is_locked}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
            >
              <option value="balanced">Équilibrée entre les salles</option>
              <option value="fill_first">Remplir la 1re salle d’abord</option>
            </select>
          </div>

          <button
            type="button"
            disabled={exam.is_locked || !capacityOk || splitMutation.isPending}
            onClick={() => splitMutation.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-primary hover:opacity-95 px-5 py-2.5 text-xs font-bold text-primary-foreground cursor-pointer disabled:opacity-50"
          >
            {splitMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />}
            Appliquer la répartition
          </button>

          <div className="relative ml-auto min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chercher un étudiant (nom/CNE)…"
              className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-xs"
            />
          </div>
        </div>
      </section>

      {/* Bulk Transfer Bar */}
      {selectedSeatings.size > 0 && !exam.is_locked && (
        <div className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400 bg-amber-50 dark:bg-amber-950/60 px-4 py-3 text-xs shadow-lg">
          <span className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4" />
            {selectedSeatings.size} étudiant(s) sélectionné(s)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkTargetRoomId}
              onChange={(e) => setBulkTargetRoomId(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
            >
              <option value="">Déplacer vers…</option>
              {rooms.map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.effective_exam_capacity} pl.)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!bulkTargetRoomId || bulkMoveMutation.isPending}
              onClick={() => bulkMoveMutation.mutate()}
              className="rounded-lg bg-[#0B1F3F] hover:bg-[#133A72] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              {bulkMoveMutation.isPending ? 'Transfert…' : 'Transférer & renuméroter'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedSeatings(new Set())}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* Room-by-Room Interactive Board */}
      {allocations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
          Aucun étudiant placé pour le moment. Sélectionnez une ou plusieurs salles ci-dessus puis cliquez sur <strong>« Appliquer la répartition »</strong>.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {allocations.map((alloc: any) => {
            const visibleStudents = (alloc.students || []).filter((s: any) =>
              queryLower ? `${s.name} ${s.cne} ${s.seat_number}`.toLowerCase().includes(queryLower) : true
            )
            const fillPct = alloc.effective_exam_capacity > 0
              ? Math.min(100, Math.round((alloc.students.length / alloc.effective_exam_capacity) * 100))
              : 0
            const overCap = alloc.effective_exam_capacity > 0 && alloc.students.length > alloc.effective_exam_capacity

            return (
              <div key={alloc.room_id} className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden flex flex-col">
                <div className="bg-muted/50 border-b border-border p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                        {alloc.room_name}
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-mono font-bold text-primary">
                          {alloc.range_from} → {alloc.range_to}
                        </span>
                      </h3>
                      <p className="text-[11px] text-muted-foreground font-mono">
                        {alloc.students.length} / {alloc.effective_exam_capacity || '—'} places examen
                        {overCap && <span className="ml-2 font-bold text-rose-600">Dépassement !</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openAuthenticatedUrl(`${api.defaults.baseURL || '/api'}/exam-planning/${exam.id}/door-sign?room_id=${alloc.room_id}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card hover:bg-muted px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                      >
                        <FileText className="h-3 w-3 text-primary" /> Affiche
                      </button>
                      <button
                        type="button"
                        onClick={() => openAuthenticatedUrl(`${api.defaults.baseURL || '/api'}/exam-planning/${exam.id}/room-kit-zip?room_id=${alloc.room_id}`)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F3F] hover:bg-[#133A72] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
                      >
                        <Package className="h-3 w-3 text-[#DFA642]" /> Kit ZIP
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn('h-full rounded-full transition-all', overCap ? 'bg-rose-500' : fillPct >= 90 ? 'bg-amber-500' : 'bg-emerald-500')}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>

                <div className="max-h-96 overflow-y-auto divide-y divide-border text-xs">
                  {visibleStudents.map((st: any) => (
                    <div key={st.seating_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 hover:bg-muted/30">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          disabled={exam.is_locked}
                          checked={selectedSeatings.has(Number(st.seating_id))}
                          onChange={() => toggleSeating(Number(st.seating_id))}
                          className="h-3.5 w-3.5 accent-[#0B1F3F]"
                        />
                        <span className="w-10 rounded bg-muted px-1.5 py-0.5 text-center font-mono text-[10px] font-bold">
                          N°{st.seat_number}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">{st.name}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">{st.cne}</div>
                        </div>
                      </div>
                      {!exam.is_locked && (
                        <select
                          aria-label={`Déplacer ${st.name} vers une autre salle`}
                          value={alloc.room_id}
                          disabled={moveMutation.isPending}
                          onChange={(e) => {
                            const targetId = Number(e.target.value)
                            if (targetId && targetId !== Number(alloc.room_id)) {
                              moveMutation.mutate({ seating_id: Number(st.seating_id), target_room_id: targetId })
                            }
                          }}
                          className="rounded-lg border border-border bg-background px-2 py-1 text-[10px] font-semibold"
                        >
                          {rooms.map((r: any) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                  {visibleStudents.length === 0 && (
                    <p className="py-6 text-center text-muted-foreground">Aucun étudiant correspondant au filtre.</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
