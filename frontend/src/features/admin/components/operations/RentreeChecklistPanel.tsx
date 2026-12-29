import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowRight, CalendarCheck, CheckCircle2, Circle, Layers, RefreshCw, Sparkles } from 'lucide-react'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'
import { cn } from '@shared/lib/utils'

interface ChecklistStep {
  key: string
  order: number
  title: string
  description: string
  done: boolean
  metric: string
  action_link?: string
  action_label?: string
  is_open?: boolean
  cours_start?: string
  td_tp_start?: string
}

interface RentreeResponse {
  success: boolean
  data: {
    academic_year: { id: number; label: string; is_locked: boolean } | null
    done_count: number
    total_count: number
    readiness_percent: number
    steps: ChecklistStep[]
  }
}

export default function RentreeChecklistPanel() {
  const qc = useQueryClient()
  const [coursStart, setCoursStart] = useState('')
  const [tdTpStart, setTdTpStart] = useState('')
  const [dispatching, setDispatching] = useState(false)
  const [savingDates, setSavingDates] = useState(false)
  const [togglingReinsc, setTogglingReinsc] = useState(false)

  const query = useQuery({
    queryKey: ['admin-rentree-checklist'],
    queryFn: () => api.get<RentreeResponse>('/admin/rentree-checklist').then((r) => r.data.data),
  })

  useEffect(() => {
    const datesStep = query.data?.steps.find((s) => s.key === 'official_dates')
    if (datesStep) {
      setCoursStart(datesStep.cours_start ?? '')
      setTdTpStart(datesStep.td_tp_start ?? '')
    }
  }, [query.data])

  async function handleDispatch() {
    setDispatching(true)
    try {
      const res = await api.post<{ message: string }>('/admin/rentree-checklist/dispatch-subgroups')
      toast.success(res.data.message)
      void qc.invalidateQueries({ queryKey: ['admin-rentree-checklist'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Erreur lors de la répartition TD.'
      )
    } finally {
      setDispatching(false)
    }
  }

  async function handleSaveDates() {
    if (!coursStart.trim() || !tdTpStart.trim()) {
      toast.error('Veuillez renseigner les deux dates officielles.')
      return
    }
    setSavingDates(true)
    try {
      await api.post('/admin/rentree-checklist/official-dates', {
        cours_start: coursStart.trim(),
        td_tp_start: tdTpStart.trim(),
      })
      toast.success('Dates officielles de rentrée enregistrées.')
      void qc.invalidateQueries({ queryKey: ['admin-rentree-checklist'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Impossible d’enregistrer les dates.'
      )
    } finally {
      setSavingDates(false)
    }
  }

  async function handleToggleReinscriptions(nextOpen: boolean) {
    setTogglingReinsc(true)
    try {
      await api.post('/admin/rentree-checklist/toggle-reinscriptions', { is_open: nextOpen })
      toast.success(nextOpen ? 'Réinscriptions ouvertes !' : 'Réinscriptions fermées.')
      void qc.invalidateQueries({ queryKey: ['admin-rentree-checklist'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Erreur lors du changement de statut.'
      )
    } finally {
      setTogglingReinsc(false)
    }
  }

  const data = query.data

  return (
    <div className="space-y-6">
      {/* Global Readiness Banner */}
      <div className="rounded-2xl border border-[#1E3A5F]/20 bg-gradient-to-r from-[#0F2744] to-[#1B3A5C] p-6 text-white shadow-md">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F5DC8B]">
              <Sparkles className="h-3.5 w-3.5" />
              Checklist de Rentrée — {data?.academic_year?.label ?? 'Année non définie'}
            </p>
            <h3 className="mt-1 text-2xl font-bold">
              {data ? `${data.done_count} / ${data.total_count} étapes prêtes (${data.readiness_percent}%)` : 'Calcul...'}
            </h3>
          </div>
          <Button
            variant="outline"
            className="border-white/25 bg-white/10 text-white hover:bg-white/20"
            leadingIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => query.refetch()}
          >
            Actualiser l’état
          </Button>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-emerald-400 transition-all duration-500"
            style={{ width: `${data?.readiness_percent ?? 0}%` }}
          />
        </div>
      </div>

      {/* 6 Guided Steps */}
      <div className="grid gap-4 md:grid-cols-2">
        {(data?.steps ?? []).map((step) => (
          <div
            key={step.key}
            className={cn(
              'flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition',
              step.done ? 'border-emerald-200 bg-emerald-50/40' : 'border-border bg-card'
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      step.done ? 'bg-emerald-600 text-white' : 'bg-primary/10 text-primary'
                    )}
                  >
                    {step.done ? <CheckCircle2 className="h-4 w-4" /> : step.order}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-foreground">{step.title}</h4>
                    <p className="mt-0.5 text-xs text-muted-foreground">{step.description}</p>
                  </div>
                </div>
                {!step.done && <Circle className="h-4 w-4 shrink-0 text-amber-500" />}
              </div>
              <p className="mt-3 rounded-lg bg-background/80 px-3 py-1.5 text-xs font-semibold text-foreground ring-1 ring-border">
                {step.metric}
              </p>

              {/* Inline Official Dates Form for Step 5 */}
              {step.key === 'official_dates' && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Cours : ex. 15 Septembre 2026"
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    value={coursStart}
                    onChange={(e) => setCoursStart(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="TD/TP : ex. 22 Septembre 2026"
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    value={tdTpStart}
                    onChange={(e) => setTdTpStart(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
              {step.key === 'td_subgroups' && (
                <Button
                  size="sm"
                  leadingIcon={<Layers className="h-3.5 w-3.5" />}
                  isLoading={dispatching}
                  onClick={handleDispatch}
                >
                  Dispatcher 1-Clic
                </Button>
              )}
              {step.key === 'official_dates' && (
                <Button
                  size="sm"
                  leadingIcon={<CalendarCheck className="h-3.5 w-3.5" />}
                  isLoading={savingDates}
                  onClick={handleSaveDates}
                >
                  Enregistrer les dates
                </Button>
              )}
              {step.key === 'reinscriptions' && (
                <Button
                  size="sm"
                  variant={step.is_open ? 'outline' : 'primary'}
                  isLoading={togglingReinsc}
                  onClick={() => handleToggleReinscriptions(!step.is_open)}
                >
                  {step.is_open ? 'Fermer la campagne' : 'Ouvrir 1-Clic'}
                </Button>
              )}
              {step.action_link && (
                <Link
                  to={step.action_link}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  {step.action_label}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
