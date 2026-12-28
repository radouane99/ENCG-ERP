import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { examsApi } from '@shared/api/exams'
import { useAuthStore } from '@stores/authStore'
import { ADMIN_ROLES, userCanAccessRoles } from '@shared/lib/routeAccess'
import { openAuthenticatedUrl } from '@shared/lib/documentAccess'
import api from '@shared/lib/api'

const slots: Record<string, number> = { '08:30': 120, '10:45': 90, '14:30': 120, '16:45': 90 }

function PlanningForm({ details }: { details: any }) {
  const exam = details.exam
  const user = useAuthStore((s) => s.user)
  const isAdmin = userCanAccessRoles(user?.roles, ADMIN_ROLES)
  const queryClient = useQueryClient()
  const [reschedule, setReschedule] = useState(false)
  const [reason, setReason] = useState('')
  const [acknowledged, setAcknowledged] = useState(false)
  const [secondRoomId, setSecondRoomId] = useState('')
  const [splitAllocations, setSplitAllocations] = useState<Array<{
    room_id: number
    room_name: string
    exam_capacity: number
    assigned_count: number
    range_from: string
    range_to: string
  }> | null>(null)
  const [form, setForm] = useState({ exam_date: String(exam.exam_date || '').slice(0, 10), start_time: String(exam.start_time || '').slice(0, 5), room_id: String(exam.room_id || ''), duration_minutes: Number(exam.duration_minutes || 120) })
  const { data: rooms = [] } = useQuery({ queryKey: ['exam-edit-rooms'], queryFn: async () => (await api.get('/rooms')).data.data || [] })
  const { data: policyData } = useQuery({
    queryKey: ['exam-policy-slots'],
    queryFn: async () => {
      try {
        const res = await examsApi.getExamSlots()
        return res?.data as Array<{ start: string; duration: number; label?: string }> | undefined
      } catch {
        return undefined
      }
    },
    staleTime: 60_000,
    retry: false,
  })
  const dynamicSlots: Record<string, number> = policyData && policyData.length > 0
    ? Object.fromEntries(policyData.map((s) => [s.start, Number(s.duration) || 120]))
    : slots
  const { data: diagnostics, isFetching: isCheckingDiagnostics } = useQuery({
    queryKey: ['exam-slot-diagnostics', exam.id, form.room_id, form.exam_date, form.start_time, form.duration_minutes],
    queryFn: () => examsApi.checkRoomConflict({
      room_id: Number(form.room_id),
      group_id: exam.group_id ? Number(exam.group_id) : undefined,
      exam_date: form.exam_date,
      start_time: form.start_time,
      duration_minutes: form.duration_minutes,
      exclude_exam_id: Number(exam.id),
    }),
    enabled: Boolean(form.room_id && form.exam_date && form.start_time),
    staleTime: 10_000,
  })
  const protectedPlan = exam.is_locked || exam.grades_published || details.seatings?.some((seat: any) => seat.sent_at || ['sent', 'present', 'absent', 'late'].includes(seat.status)) || details.surveillances?.some((row: any) => row.sent_at || row.confirmed_at || row.signed_at) || details.incidents?.length > 0
  const canReschedule = protectedPlan && !exam.is_locked && !exam.grades_published && !details.incidents?.length && !details.seatings?.some((seat: any) => seat.is_present != null || ['present', 'absent', 'late'].includes(seat.status)) && !details.surveillances?.some((row: any) => row.signed_at)
  const save = useMutation({
    mutationFn: () => {
      const payload = { ...form, room_id: Number(form.room_id), planning_revision: exam.planning_revision, reason }
      return reschedule
        ? api.post(`/exam-planning/${exam.id}/reschedule`, payload, { suppressToast: true } as any)
        : api.put(`/exam-planning/${exam.id}/planning`, payload, { suppressToast: true } as any)
    },
    onSuccess: async (res: any) => {
      const notifiedCount = Number(res?.data?.notified_count || 0)
      const notifySuffix = notifiedCount > 0 ? ` (${notifiedCount} personne(s) notifiée(s))` : ''
      toast.success(
        reschedule
          ? `Épreuve reprogrammée et notifications portail enregistrées${notifySuffix}. Renvoyez les emails depuis les convocations.`
          : `Planning enregistré${notifySuffix}.`
      )
      await queryClient.invalidateQueries({ queryKey: ['admin-exams'] })
      await queryClient.invalidateQueries({ queryKey: ['exam-details', String(exam.id)] })
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || 'Le planning n’a pas été enregistré.'),
  })
  const hasWarnings = Boolean(diagnostics?.capacity_warning || (diagnostics?.overload_warnings?.length ?? 0) > 0)
  const splitMutation = useMutation({
    mutationFn: () => examsApi.splitExamRooms(Number(exam.id), [Number(form.room_id), Number(secondRoomId)]),
    onSuccess: async (res: any) => {
      setSplitAllocations(Array.isArray(res?.allocations) ? res.allocations : null)
      toast.success(res?.message || 'Répartition multi-salles effectuée par ordre alphabétique.')
      await queryClient.invalidateQueries({ queryKey: ['exam-details', String(exam.id)] })
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Répartition multi-salles impossible.')
    },
  })
  const primaryRoomObj = rooms.find((r: any) => String(r.id) === form.room_id)
  const secondRoomObj = rooms.find((r: any) => String(r.id) === secondRoomId)
  const primaryExamCap = primaryRoomObj ? (primaryRoomObj.exam_capacity ?? Math.floor((primaryRoomObj.capacity || 0) / 2)) : 0
  const secondExamCap = secondRoomObj ? (secondRoomObj.exam_capacity ?? Math.floor((secondRoomObj.capacity || 0) / 2)) : 0
  return <form onSubmit={event => { event.preventDefault(); if (!save.isPending) save.mutate() }} className="rounded-2xl border bg-card p-5 md:p-7 space-y-6">
    <dl className="grid gap-4 sm:grid-cols-3 text-sm">
      <div><dt className="text-muted-foreground">Module</dt><dd className="font-semibold">{exam.module?.name || '—'}</dd></div>
      <div><dt className="text-muted-foreground">Groupe</dt><dd className="font-semibold">{exam.group?.name || '—'}</dd></div>
      <div><dt className="text-muted-foreground">Session</dt><dd className="font-semibold">{exam.exam_session?.name || `Session ${exam.exam_session_id}`}</dd></div>
    </dl>
    {protectedPlan && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Cette épreuve est déjà diffusée, confirmée, émargée ou verrouillée. Son planning est conservé pour protéger les convocations et les PV.</p>}
    {canReschedule && <section className="rounded-xl border p-4 space-y-3" aria-label="Reprogrammation après diffusion">
      <label className="flex items-start gap-2 text-sm font-medium"><input type="checkbox" checked={reschedule} onChange={event => { setReschedule(event.target.checked); setAcknowledged(false) }} />Reprogrammer et réémettre les convocations</label>
      {reschedule && <>
        <p className="text-sm text-muted-foreground">Les anciens QR seront invalidés et les confirmations des surveillants annulées. Les personnes concernées recevront une notification portail. Les emails devront être renvoyés depuis les convocations.</p>
        <label htmlFor="reschedule-reason" className="block text-sm font-medium">Motif de reprogrammation</label>
        <textarea id="reschedule-reason" required minLength={10} maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} className="w-full border bg-background p-3 rounded-[var(--control-radius)]" />
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />Je confirme le renouvellement des convocations et le suivi des emails.</label>
      </>}
    </section>}
    {diagnostics && (
      <div className="space-y-2" aria-live="polite">
        {(diagnostics.holiday || diagnostics.student_conflicts_count > 0 || diagnostics.has_conflict) && (
          <div role="alert" className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-800 p-3.5 text-sm text-red-900 dark:text-red-200 space-y-1">
            <p className="font-bold flex items-center gap-2"><ShieldAlert className="w-4 h-4 shrink-0" /> Conflit détecté sur ce créneau</p>
            {diagnostics.holiday && <p>Jour férié / vacances académiques : <strong>{diagnostics.holiday}</strong></p>}
            {diagnostics.student_conflicts_count > 0 && <p>{diagnostics.student_conflicts_count} conflit(s) d’étudiant(s) sur ce créneau (rattrapage/dettes).</p>}
            {!diagnostics.holiday && !(diagnostics.student_conflicts_count > 0) && diagnostics.has_conflict && <p>{diagnostics.message}</p>}
          </div>
        )}
        {hasWarnings && (
          <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3.5 text-sm text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> Avertissements capacité / charge</p>
            {diagnostics.capacity_warning && (
              <p>
                {diagnostics.capacity_warning}
                {typeof diagnostics.effective_exam_capacity === 'number' && typeof diagnostics.expected_students === 'number'
                  ? ` (Capacité examen 50% : ${diagnostics.effective_exam_capacity} pl. / ${diagnostics.expected_students} inscrits)`
                  : ''}
              </p>
            )}
            {(diagnostics.overload_warnings || []).map((warning: string, index: number) => (
              <p key={index}>• {warning}</p>
            ))}
            {diagnostics.capacity_warning && !exam.is_locked && (
              <div className="mt-3 rounded-lg border border-amber-400/60 bg-white/70 dark:bg-slate-900/50 p-3 space-y-2">
                <p className="font-semibold text-xs uppercase tracking-wide">
                  Scinder automatiquement sur 2 salles (ordre alphabétique A–K / L–Z)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Deuxième salle pour la répartition"
                    value={secondRoomId}
                    onChange={(e) => setSecondRoomId(e.target.value)}
                    className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                  >
                    <option value="">Choisir une 2e salle…</option>
                    {rooms
                      .filter((r: any) => String(r.id) !== form.room_id)
                      .map((r: any) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.exam_capacity ?? Math.floor((r.capacity || 0) / 2)} pl. examen)
                        </option>
                      ))}
                  </select>
                  {secondRoomId && (
                    <span className="text-xs font-mono">
                      Total : <strong>{primaryExamCap + secondExamCap}</strong> pl. / {diagnostics.expected_students ?? '—'} ét.
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!form.room_id || !secondRoomId || splitMutation.isPending}
                    onClick={() => splitMutation.mutate()}
                    className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {splitMutation.isPending ? 'Répartition…' : 'Scinder sur 2 salles (A–K / L–Z)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        {splitAllocations && splitAllocations.length > 0 && (
          <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-3.5 text-xs text-emerald-900 dark:text-emerald-200 space-y-2">
            <p className="font-bold">Répartition multi-salles enregistrée :</p>
            <div className="flex flex-wrap gap-2">
              {splitAllocations.map((alloc) => (
                <div key={alloc.room_id} className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-white/80 dark:bg-slate-900 px-2.5 py-1">
                  <span>
                    <strong>{alloc.room_name}</strong> : {alloc.assigned_count} ét. [{alloc.range_from} → {alloc.range_to}]
                  </span>
                  <button
                    type="button"
                    onClick={() => openAuthenticatedUrl(`${api.defaults.baseURL || '/api'}/exam-planning/${exam.id}/door-sign?room_id=${alloc.room_id}`)}
                    className="text-primary underline font-semibold cursor-pointer"
                  >
                    Affiche PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthenticatedUrl(`${api.defaults.baseURL || '/api'}/exam-planning/${exam.id}/room-kit-zip?room_id=${alloc.room_id}`)}
                    className="text-emerald-700 dark:text-emerald-300 underline font-semibold cursor-pointer"
                  >
                    Kit Salle ZIP
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {!diagnostics.has_conflict && !hasWarnings && (
          <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-3 text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Créneau vérifié : aucun conflit détecté · Capacité examen {diagnostics.effective_exam_capacity ?? '—'} pl.
              {isCheckingDiagnostics ? ' (actualisation...)' : ''}
            </span>
          </p>
        )}
      </div>
    )}
    <fieldset disabled={(protectedPlan && !reschedule) || save.isPending || !exam.planning_revision} className="grid gap-4 sm:grid-cols-2 disabled:opacity-60">
      <div><label htmlFor="exam-date" className="block text-sm font-medium mb-2">Date de l’épreuve</label><input id="exam-date" required type="date" value={form.exam_date} onChange={event => setForm(previous => ({ ...previous, exam_date: event.target.value }))} className="w-full border bg-background p-3 rounded-[var(--control-radius)]" /></div>
      <div><label htmlFor="exam-slot" className="block text-sm font-medium mb-2">Créneau</label><select id="exam-slot" value={form.start_time} onChange={event => setForm(previous => ({ ...previous, start_time: event.target.value, duration_minutes: dynamicSlots[event.target.value] || previous.duration_minutes }))} className="w-full border bg-background p-3 rounded-[var(--control-radius)]">
        {!dynamicSlots[form.start_time] && <option value={form.start_time}>{form.start_time} — créneau existant</option>}
        {Object.entries(dynamicSlots).map(([time, duration]) => <option key={time} value={time}>{time} · {duration} min</option>)}
      </select></div>
      <div><label htmlFor="exam-room" className="block text-sm font-medium mb-2">Salle</label><select id="exam-room" required value={form.room_id} onChange={event => setForm(previous => ({ ...previous, room_id: event.target.value }))} className="w-full border bg-background p-3 rounded-[var(--control-radius)]">
        <option value="">Choisir une salle</option>
        {!rooms.some((room: any) => String(room.id) === form.room_id) && exam.room && <option value={exam.room_id}>{exam.room.name}</option>}
        {rooms.map((room: any) => <option key={room.id} value={room.id}>{room.name} ({room.exam_capacity ?? Math.floor((room.capacity || 0) / 2)} pl. examen)</option>)}
      </select></div>
      <p className="self-end rounded-lg bg-muted p-3 text-sm">Durée : {form.duration_minutes} min. Les durées des créneaux officiels sont contrôlées par le serveur.</p>
      <button type="submit" disabled={save.isPending || (reschedule && (!acknowledged || reason.trim().length < 10))} className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-50">{save.isPending ? 'Enregistrement…' : reschedule ? 'Reprogrammer et réémettre' : 'Enregistrer le planning'}</button>
    </fieldset>
    <div className="flex flex-wrap gap-4 text-sm">
      <Link to={`/admin/convocations?session_id=${exam.exam_session_id}`} className="text-primary underline">Gérer les affectations de surveillance et les convocations</Link>
      <Link to={`/admin/exams/${exam.id}/repartition`} className="text-teal-700 dark:text-teal-300 font-semibold underline">Ouvrir le Studio de Répartition multi-salles</Link>
      {isAdmin && (
        <Link to="/admin/exams/settings" className="text-muted-foreground underline">Paramètres généraux des examens</Link>
      )}
    </div>
  </form>
}

export default function AdminExamEditPage() {
  const { id } = useParams()
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['exam-details', id], queryFn: () => examsApi.getExamDetails(Number(id)), enabled: !!id })
  return <main className="mx-auto max-w-5xl space-y-5 pb-24">
    <Link to="/admin/exams" className="text-sm text-primary underline">Retour au planning des examens</Link>
    <h1 className="erp-page-title">Modifier le planning de l’épreuve</h1>
    {isPending && <p role="status">Chargement de l’épreuve…</p>}
    {isError && <div role="alert">Épreuve indisponible. <button type="button" onClick={() => void refetch()} className="underline">Réessayer</button></div>}
    {data?.exam && <PlanningForm key={`${data.exam.id}:${data.exam.planning_revision}`} details={data} />}
  </main>
}
