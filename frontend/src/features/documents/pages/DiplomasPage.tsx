import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Award, Search, Printer, ExternalLink, RefreshCw } from 'lucide-react'
import { cn } from '@shared/lib/utils'
import api from '@shared/lib/api'

interface GraduatedStudent {
  id: number
  student_number?: string
  cne?: string
  first_name?: string
  last_name?: string
  user?: { name?: string }
  filiere?: { name?: string; code?: string }
  latest_pathway?: { filiere?: { name?: string; code?: string }; academic_year?: { label?: string } }
  status?: string
}

export default function DiplomasPage() {
  const [search, setSearch] = useState('')

  const { data: students = [], isLoading, refetch } = useQuery<GraduatedStudent[]>({
    queryKey: ['admin-graduated-students'],
    queryFn: async () => {
      const res = await api.get('/students', { params: { status: 'graduated', per_page: 200 } })
      const raw = res.data?.data?.data ?? res.data?.data ?? res.data ?? []
      return Array.isArray(raw) ? raw : []
    },
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return students
    return students.filter((s) => {
      const fullName = s.user?.name || `${s.first_name || ''} ${s.last_name || ''}`
      const filiere = s.filiere?.name || s.latest_pathway?.filiere?.name || ''
      const ref = s.student_number || s.cne || String(s.id)
      return `${fullName} ${filiere} ${ref}`.toLowerCase().includes(q)
    })
  }, [students, search])

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-amber-600 flex items-center gap-2 erp-page-title">
            <Award className="w-7 h-7" /> Édition des Diplômes
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Registre réel des lauréats diplômés (données certifiées en base PostgreSQL).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium shadow-sm hover:bg-primary/90 text-sm cursor-pointer"
        >
          <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
          <span>Actualiser le registre</span>
        </button>
      </div>

      <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b bg-muted/20 flex items-center justify-between gap-4 flex-wrap">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un lauréat (nom, CNE, filière)..."
              className="w-full pl-9 pr-4 py-2 text-sm border rounded-[var(--control-radius)] bg-background"
            />
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            {filtered.length} lauréat(s) diplômé(s)
          </span>
        </div>

        <table className="w-full text-sm text-left">
          <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
            <tr>
              <th className="px-6 py-3 font-semibold">CNE / Matricule</th>
              <th className="px-6 py-3 font-semibold">Lauréat</th>
              <th className="px-6 py-3 font-semibold">Filière</th>
              <th className="px-6 py-3 font-semibold text-center">Statut</th>
              <th className="px-6 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-muted-foreground text-xs">
                  Chargement des lauréats diplômés…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-muted-foreground text-xs">
                  Aucun lauréat diplômé enregistré pour le moment. Les diplômes apparaissent automatiquement après délibération annuelle de fin de cycle.
                </td>
              </tr>
            ) : (
              filtered.map((s) => {
                const name = s.user?.name || `${s.first_name || ''} ${s.last_name || ''}`.trim() || `Étudiant #${s.id}`
                const filiere = s.filiere?.name || s.latest_pathway?.filiere?.name || '—'
                return (
                  <tr key={s.id} className="hover:bg-muted/50">
                    <td className="px-6 py-4 font-mono font-bold text-xs">{s.cne || s.student_number || `#${s.id}`}</td>
                    <td className="px-6 py-4 font-bold">{name}</td>
                    <td className="px-6 py-4 text-muted-foreground">{filiere}</td>
                    <td className="px-6 py-4 text-center">
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-200">
                        Diplômé
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/admin/students/${s.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 rounded"
                          title="Ouvrir le dossier du lauréat"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Dossier</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
