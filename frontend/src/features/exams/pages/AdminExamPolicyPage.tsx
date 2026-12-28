import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Clock,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { examsApi } from '@shared/api/exams'
import { cn } from '@shared/lib/utils'

interface PolicySlot {
  start: string
  end?: string
  duration: number
  label: string
}

interface ExamPolicy {
  slots: PolicySlot[]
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

function computeEndTime(start: string, duration: number): string {
  const [hStr, mStr] = (start || '08:30').split(':')
  const total = (Number(hStr) || 0) * 60 + (Number(mStr) || 0) + (Number(duration) || 120)
  const h = String(Math.floor(total / 60) % 24).padStart(2, '0')
  const m = String(total % 60).padStart(2, '0')
  return `${h}:${m}`
}

export default function AdminExamPolicyPage() {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<ExamPolicy | null>(null)
  const [initialJson, setInitialJson] = useState<string>('')

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['exam-policy'],
    queryFn: examsApi.getExamPolicy,
  })

  useEffect(() => {
    if (data?.data) {
      const normalized = data.data as ExamPolicy
      setForm(normalized)
      setInitialJson(JSON.stringify(normalized))
    }
  }, [data])

  const isDirty = useMemo(() => {
    if (!form || !initialJson) return false
    return JSON.stringify(form) !== initialJson
  }, [form, initialJson])

  const saveMutation = useMutation({
    mutationFn: () => examsApi.updateExamPolicy(form as Record<string, any>),
    onSuccess: (res: any) => {
      const saved = res?.data as ExamPolicy
      if (saved) {
        setForm(saved)
        setInitialJson(JSON.stringify(saved))
      }
      void queryClient.invalidateQueries({ queryKey: ['exam-policy'] })
      toast.success(res?.message || 'Paramètres généraux des examens enregistrés.')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’enregistrer les paramètres.')
    },
  })

  const resetMutation = useMutation({
    mutationFn: () => examsApi.resetExamPolicy(),
    onSuccess: (res: any) => {
      const defaults = res?.data as ExamPolicy
      if (defaults) {
        setForm(defaults)
        setInitialJson(JSON.stringify(defaults))
      }
      void queryClient.invalidateQueries({ queryKey: ['exam-policy'] })
      toast.success(res?.message || 'Paramètres réinitialisés aux valeurs officielles ENCG Fès.')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible de réinitialiser les paramètres.')
    },
  })

  const updateField = <K extends keyof ExamPolicy>(key: K, value: ExamPolicy[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  const updateSlot = (index: number, patch: Partial<PolicySlot>) => {
    setForm((prev) => {
      if (!prev) return prev
      const nextSlots = prev.slots.map((slot, idx) => (idx === index ? { ...slot, ...patch } : slot))
      return { ...prev, slots: nextSlots }
    })
  }

  const addSlot = () => {
    setForm((prev) => {
      if (!prev || prev.slots.length >= 8) return prev
      return {
        ...prev,
        slots: [...prev.slots, { start: '18:30', duration: 90, label: `Créneau ${prev.slots.length + 1}` }],
      }
    })
  }

  const removeSlot = (index: number) => {
    setForm((prev) => {
      if (!prev || prev.slots.length <= 1) return prev
      return { ...prev, slots: prev.slots.filter((_, idx) => idx !== index) }
    })
  }

  if (isPending || (!form && !isError)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Chargement de la politique générale des examens…</p>
      </div>
    )
  }

  if (isError || !form) {
    return (
      <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-destructive">Impossible de charger les paramètres d’examens.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground cursor-pointer"
        >
          Réessayer
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-28">
      {/* Executive Header */}
      <div className="relative overflow-hidden rounded-2xl border border-blue-900/40 bg-gradient-to-r from-[#0B1F3F] via-[#133A72] to-[#1d4e89] p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              <Settings className="h-3.5 w-3.5" />
              Configuration Générale • Zéro Code
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Paramètres &amp; Règles des Examens
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-blue-100/85">
              Adaptez les créneaux horaires, le taux de capacité des salles, les règles de surveillance, les délais de justification et les rappels automatiques directement depuis cette interface.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/admin/exams"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Planning
            </Link>
            <button
              type="button"
              disabled={resetMutation.isPending}
              onClick={() => {
                if (window.confirm('Réinitialiser tous les paramètres aux valeurs officielles ENCG Fès ?')) {
                  resetMutation.mutate()
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Valeurs par défaut
            </button>
          </div>
        </div>
      </div>

      {/* Card 1: Créneaux Horaires Officiels */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Clock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Créneaux Horaires Officiels</h2>
              <p className="text-xs text-muted-foreground">Appliqués à la planification, à l’édition des épreuves et à la génération automatique.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              Pause entre créneaux (min)
              <input
                type="number"
                min={0}
                max={60}
                value={form.break_minutes}
                onChange={(e) => updateField('break_minutes', Number(e.target.value))}
                className="w-16 rounded-lg border border-border bg-background px-2.5 py-1.5 text-center font-mono text-xs text-foreground"
              />
            </label>
            <button
              type="button"
              onClick={addSlot}
              disabled={form.slots.length >= 8}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3F] hover:bg-[#133A72] px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5 text-[#DFA642]" />
              Ajouter un créneau
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">Libellé</th>
                <th className="px-3 py-2 text-left">Heure Début</th>
                <th className="px-3 py-2 text-left">Durée (min)</th>
                <th className="px-3 py-2 text-left">Heure Fin (auto)</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {form.slots.map((slot, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) => updateSlot(idx, { label: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-semibold"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="time"
                      value={slot.start}
                      onChange={(e) => updateSlot(idx, { start: e.target.value })}
                      className="rounded-lg border border-border bg-background px-3 py-1.5 font-mono"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      min={30}
                      max={240}
                      step={15}
                      value={slot.duration}
                      onChange={(e) => updateSlot(idx, { duration: Number(e.target.value) })}
                      className="w-24 rounded-lg border border-border bg-background px-3 py-1.5 font-mono"
                    />
                  </td>
                  <td className="px-3 py-2.5 font-mono font-bold text-primary">
                    {computeEndTime(slot.start, slot.duration)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={form.slots.length <= 1}
                      onClick={() => removeSlot(idx)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      title="Supprimer ce créneau"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card 2: Capacité & Répartition des Salles */}
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 border-b border-border pb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-700 dark:text-teal-300">
              <SlidersHorizontal className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Capacité &amp; Répartition des Salles</h2>
              <p className="text-xs text-muted-foreground">Utilisé par défaut pour le calcul de places et le Studio de Répartition.</p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Taux de capacité en mode examen</span>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-primary">
                {form.room_capacity_ratio}%
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={form.room_capacity_ratio}
              onChange={(e) => updateField('room_capacity_ratio', Number(e.target.value))}
              className="w-full accent-[#0B1F3F]"
            />
            <div className="flex flex-wrap gap-2">
              {[50, 60, 75, 100].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateField('room_capacity_ratio', preset)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer',
                    form.room_capacity_ratio === preset
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
                  )}
                >
                  {preset}% {preset === 50 ? '(1 place / 2)' : preset === 100 ? '(Plein)' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">Ordre de placement par défaut</label>
              <select
                value={form.seating_order_mode}
                onChange={(e) => updateField('seating_order_mode', e.target.value as ExamPolicy['seating_order_mode'])}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
              >
                <option value="alphabetical">Alphabétique (Nom A → Z)</option>
                <option value="cne">Par CNE / Code Massar</option>
                <option value="anti_cheat_mixed">Aléatoire stable (Anti-triche)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Stratégie de répartition multi-salles</label>
              <select
                value={form.auto_split_strategy}
                onChange={(e) => updateField('auto_split_strategy', e.target.value as ExamPolicy['auto_split_strategy'])}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
              >
                <option value="balanced">Équilibrée (parts égales)</option>
                <option value="fill_first">Remplir salle 1 d’abord</option>
              </select>
            </div>
          </div>
        </section>

        {/* Card 3: Surveillance & Équité Enseignants */}
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 border-b border-border pb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
              <Users className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Surveillance &amp; Équité Enseignants</h2>
              <p className="text-xs text-muted-foreground">Pilote l’affectation automatique, le remplacement Jour J et le bilan d’équité.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="mb-1 block font-bold">Surveillants / salle</label>
              <input
                type="number"
                min={1}
                max={6}
                value={form.proctors_per_room}
                onChange={(e) => updateField('proctors_per_room', Number(e.target.value))}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold">Max séances / jour</label>
              <input
                type="number"
                min={1}
                max={5}
                value={form.max_proctor_duties_per_day}
                onChange={(e) => updateField('max_proctor_duties_per_day', Number(e.target.value))}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold">Plafond heures / jour</label>
              <input
                type="number"
                min={2}
                max={12}
                value={form.max_proctor_hours_per_day}
                onChange={(e) => updateField('max_proctor_hours_per_day', Number(e.target.value))}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold">Seuil surcharge (+h / moy.)</label>
              <input
                type="number"
                min={0.5}
                max={6}
                step={0.5}
                value={form.equity_overload_delta_hours}
                onChange={(e) => updateField('equity_overload_delta_hours', Number(e.target.value))}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Card 4: Règles Étudiants, Délais & Contrôles */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Règles Étudiants, Délais Légaux &amp; Contrôle PV</h2>
            <p className="text-xs text-muted-foreground">Paramètres appliqués instantanément au portail étudiant, au cron de rappels et au verrouillage PV.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
          <div>
            <label className="mb-1 block font-bold">Max épreuves / jour</label>
            <input
              type="number"
              min={1}
              max={4}
              value={form.max_exams_per_day}
              onChange={(e) => updateField('max_exams_per_day', Number(e.target.value))}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Battement min (min)</label>
            <input
              type="number"
              min={0}
              max={180}
              step={5}
              value={form.min_gap_minutes}
              onChange={(e) => updateField('min_gap_minutes', Number(e.target.value))}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Délai justificatif (heures)</label>
            <input
              type="number"
              min={12}
              max={168}
              step={12}
              value={form.absence_justification_hours}
              onChange={(e) => updateField('absence_justification_hours', Number(e.target.value))}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Rappel étudiants (J-)</label>
            <input
              type="number"
              min={0}
              max={7}
              value={form.reminder_students_days_before}
              onChange={(e) => updateField('reminder_students_days_before', Number(e.target.value))}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Alerte surveillants (J-)</label>
            <input
              type="number"
              min={0}
              max={7}
              value={form.reminder_proctors_days_before}
              onChange={(e) => updateField('reminder_proctors_days_before', Number(e.target.value))}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono font-bold"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={form.require_copies_discrepancy_reason}
            onChange={(e) => updateField('require_copies_discrepancy_reason', e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#0B1F3F]"
          />
          <span>
            <strong className="block text-foreground">Exiger un motif écrit en cas d’écart Copies ≠ Présents avant scellement PV</strong>
            <span className="text-muted-foreground">Bloque la clôture du PV tant qu’aucune justification (10 caractères min.) n’est saisie lorsque le nombre de copies diffère du nombre de présents.</span>
          </span>
        </label>
      </section>

      {/* Sticky Save Bar */}
      <div className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-5 py-3 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span
            className={cn(
              'h-2.5 w-2.5 rounded-full',
              isDirty ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
            )}
          />
          <span>{isDirty ? 'Modifications non enregistrées' : 'Politique synchronisée et active'}</span>
        </div>
        <button
          type="button"
          disabled={!isDirty || saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B1F3F] hover:bg-[#133A72] px-5 py-2.5 text-xs font-bold text-white shadow-md cursor-pointer disabled:opacity-50"
        >
          {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-[#DFA642]" />}
          Enregistrer les paramètres
        </button>
      </div>
    </div>
  )
}
