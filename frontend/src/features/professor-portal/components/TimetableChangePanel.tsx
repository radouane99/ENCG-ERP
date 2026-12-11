import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, Clock, MapPin } from 'lucide-react'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'
import { toast } from 'sonner'

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export default function TimetableChangePanel({ sessions }: { sessions: any[] }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'change' | 'makeup'>('change')
  const [schedule, setSchedule] = useState('')
  const [error, setError] = useState('')
  const [day, setDay] = useState('1')
  const [start, setStart] = useState('08:30')
  const [end, setEnd] = useState('10:30')
  const [selectedRoom, setSelectedRoom] = useState('')
  const [reason, setReason] = useState('')
  const client = useQueryClient()

  const query = useQuery({
    queryKey: ['my-timetable-changes'],
    queryFn: async () => {
      const response = await api.get('/timetable/change-requests')
      if (!Array.isArray(response.data.data)) throw new Error('Suivi indisponible')
      return response.data.data.filter((row: any) => row.request_type === 'timetable_change')
    },
  })

  const roomsQuery = useQuery({
    queryKey: ['campus-rooms-for-makeup'],
    enabled: open && mode === 'makeup',
    queryFn: async () => {
      try {
        const res = await api.get('/rooms')
        const list = res.data?.data ?? res.data ?? []
        return Array.isArray(list) ? list : []
      } catch {
        return []
      }
    },
    staleTime: 60000,
  })

  const submit = useMutation({
    mutationFn: () => {
      const enrichedReason =
        mode === 'makeup'
          ? `[SÉANCE DE RATTRAPAGE${selectedRoom ? ` · Salle souhaitée : ${selectedRoom}` : ''}] ${reason.trim()}`
          : reason.trim()
      return api.post('/timetable/change-requests', {
        schedule_id: Number(schedule),
        day_of_week: Number(day),
        start_time: start,
        end_time: end,
        reason: enrichedReason,
      })
    },
    onSuccess: () => {
      toast.success(
        mode === 'makeup'
          ? 'Séance de rattrapage transmise à la scolarité pour validation et notification du groupe.'
          : 'Demande transmise à la scolarité. Votre planning reste inchangé en attente d’accord.'
      )
      setReason('')
      setSelectedRoom('')
      setOpen(false)
      void client.invalidateQueries({ queryKey: ['my-timetable-changes'] })
    },
    onError: (err: any) => setError(err.response?.data?.message || 'Demande non enregistrée.'),
  })

  const inputClass = 'block w-full rounded-lg border border-input bg-card px-3 py-2.5 text-sm text-foreground'

  return (
    <section className="erp-surface space-y-4 p-5 sm:p-6 rounded-2xl border border-border bg-card" aria-label="Demandes de changement de planning">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
            Report ou Séance de Rattrapage (1-Clic)
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Déclarez un report, sélectionnez un créneau + une salle disponible, et notifiez la scolarité et le groupe concerné.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setMode('change')
              setOpen((value) => (mode === 'change' ? !value : true))
            }}
            disabled={!sessions.length}
          >
            <Clock className="w-3.5 h-3.5 mr-1.5" />
            Modifier créneau
          </Button>
          <Button
            onClick={() => {
              setMode('makeup')
              setOpen((value) => (mode === 'makeup' ? !value : true))
            }}
            disabled={!sessions.length}
          >
            <CalendarPlus className="w-3.5 h-3.5 mr-1.5" />
            Programmer rattrapage
          </Button>
        </div>
      </div>

      {open && (
        <form
          className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-border/80"
          onSubmit={(event) => {
            event.preventDefault()
            if (!submit.isPending) {
              setError('')
              submit.mutate()
            }
          }}
        >
          {error && (
            <p role="alert" className="text-destructive text-xs font-semibold sm:col-span-2">
              {error}
            </p>
          )}

          <div className="sm:col-span-2 flex items-center gap-2 text-xs font-semibold">
            <span className="px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20">
              {mode === 'makeup' ? 'Mode : Séance de Rattrapage (avec choix de salle)' : 'Mode : Modification / Report de séance'}
            </span>
          </div>

          <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
            Séance concernée
            <select
              required
              value={schedule}
              onChange={(event) => {
                setSchedule(event.target.value)
                const row = sessions.find((item) => String(item.id) === event.target.value)
                if (row) {
                  setDay(String(row.day_of_week))
                  setStart(row.start_time.slice(0, 5))
                  setEnd(row.end_time.slice(0, 5))
                }
              }}
              className={inputClass}
            >
              <option value="">Choisir une séance publiée</option>
              {sessions.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.module_name} · {row.group_code} · {row.day_name} {row.time}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-semibold text-foreground">
            Jour souhaité
            <select value={day} onChange={(event) => setDay(event.target.value)} className={inputClass}>
              {DAYS.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-foreground">
              Début souhaité
              <input type="time" required min="08:30" max="18:45" value={start} onChange={(event) => setStart(event.target.value)} className={inputClass} />
            </label>
            <label className="space-y-1 text-xs font-semibold text-foreground">
              Fin souhaitée
              <input type="time" required min="08:30" max="18:45" value={end} onChange={(event) => setEnd(event.target.value)} className={inputClass} />
            </label>
          </div>

          {mode === 'makeup' && (
            <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#C88A1B]" />
                Salle / Amphithéâtre souhaité pour le rattrapage
              </span>
              <select value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)} className={inputClass}>
                <option value="">Attribution automatique par la scolarité</option>
                {(roomsQuery.data ?? []).map((room: any) => (
                  <option key={room.id ?? room.name} value={room.name || room.code}>
                    {room.name || room.code} {room.capacity ? `(${room.capacity} places)` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1 text-xs font-semibold text-foreground sm:col-span-2">
            Motif de la demande (min. 10 caractères)
            <textarea
              required
              minLength={10}
              maxLength={2000}
              placeholder={
                mode === 'makeup'
                  ? 'Ex : Séance de rattrapage suite à mission académique, groupe G1.1 informé...'
                  : 'Précisez la raison pédagogique ou administrative du report...'
              }
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={inputClass}
              rows={3}
            />
          </label>

          <p className="text-xs text-muted-foreground sm:col-span-2">
            Pour un Cours Magistral (CM) partagé, la demande concerne l'ensemble des groupes de la section en Amphithéâtre.
          </p>

          <div className="sm:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" isLoading={submit.isPending} disabled={!schedule || reason.trim().length < 10}>
              {mode === 'makeup' ? 'Valider & Transmettre le Rattrapage' : 'Transmettre la demande'}
            </Button>
          </div>
        </form>
      )}

      {query.isError && (
        <p role="alert" className="text-xs text-destructive">
          Suivi des demandes indisponible.{' '}
          <button className="underline font-semibold cursor-pointer" onClick={() => void query.refetch()}>
            Réessayer
          </button>
        </p>
      )}

      {Array.isArray(query.data) && query.data.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-border/70">
          {query.data.map((row: any) => (
            <div key={row.id} className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">{row.module_name}</p>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.05em] border ${
                    row.status === 'approved'
                      ? 'bg-[#2A7B76]/10 text-[#1F615D] border-[#2A7B76]/25 dark:text-[#66C7C1]'
                      : row.status === 'pending'
                      ? 'bg-[#C88A1B]/12 text-[#9A670E] border-[#C88A1B]/25 dark:text-[#DFA642]'
                      : 'bg-[#A31F24]/10 text-[#A31F24] border-[#A31F24]/25 dark:text-[#E57376]'
                  }`}
                >
                  {row.status === 'pending' ? 'En attente' : row.status === 'approved' ? 'Acceptée & appliquée' : 'Refusée'}
                </span>
              </div>
              <p className="mt-1 text-muted-foreground">{row.reason}</p>
              {row.review_note && <p className="mt-1 text-foreground font-medium">Réponse : {row.review_note}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
