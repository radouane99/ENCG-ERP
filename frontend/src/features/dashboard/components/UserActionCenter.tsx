import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ZelligeFrieze } from '@/shared/components/layout/FassiZelligeMotifs'
import { useActionCenter } from '../api/actionCenter'

export default function UserActionCenter({ actor }: { actor: 'student' | 'professor' }) {
  const query = useActionCenter(actor)
  const items = query.data?.items ?? []

  const quickLinks =
    actor === 'student'
      ? query.data?.has_student
        ? [
            { href: '/student/convocations', label: 'Convocations', icon: Calendar },
            { href: '/student/documents', label: 'Mes documents', icon: FileCheck2 },
          ]
        : []
      : [
          { href: '/professor/grades', label: 'Mes notes', icon: FileSpreadsheet },
          { href: '/professor/internships', label: 'Encadrements', icon: GraduationCap },
          { href: '/professor/schedules', label: 'Emploi du temps', icon: Calendar },
        ]

  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-border bg-card erp-surface"
      aria-label={actor === 'student' ? 'Mes prochaines démarches' : 'Mes actions enseignant'}
    >
      <ZelligeFrieze height={4} />

      <div className="p-5 sm:p-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary text-[#DFA642] flex items-center justify-center shrink-0 border border-primary/20">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  className="text-base sm:text-[17px] font-bold text-foreground tracking-tight"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  {actor === 'student' ? 'Que dois-je faire maintenant ?' : 'Mes actions prioritaires'}
                </h2>
                {!query.isPending && !query.isError && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border tabular-nums ${
                      items.length > 0
                        ? 'bg-[#C88A1B]/10 text-[#9A670E] dark:text-[#DFA642] border-[#C88A1B]/25'
                        : 'bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border-[#2A7B76]/25'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        items.length > 0 ? 'bg-[#C88A1B]' : 'bg-[#2A7B76]'
                      }`}
                    />
                    {items.length > 0 ? `${items.length} à traiter` : 'À jour'}
                  </span>
                )}
                {query.data?.academic_year && (
                  <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.06em] bg-primary/5 text-primary border border-primary/15 tabular-nums">
                    Année {query.data.academic_year}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                {actor === 'student'
                  ? 'Vos démarches et documents officiels réunis dans une seule vue.'
                  : 'Vos notes, PV et dossiers d’encadrement dans leur contexte académique.'}
              </p>
            </div>
          </div>

          <button
            aria-label="Actualiser mes actions"
            onClick={() => void query.refetch()}
            className="inline-flex items-center gap-1.5 h-9 shrink-0 rounded-lg border border-border bg-muted/40 hover:bg-muted px-3 text-xs font-semibold text-foreground transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-primary ${query.isFetching ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Actualiser</span>
          </button>
        </div>

        {/* Body Content */}
        {query.isPending ? (
          <p className="mt-4 text-sm text-muted-foreground" role="status">
            Chargement de vos démarches…
          </p>
        ) : query.isError ? (
          <p role="alert" className="mt-4 text-sm text-destructive">
            Impossible de charger vos actions.{' '}
            <button className="underline font-semibold cursor-pointer" onClick={() => void query.refetch()}>
              Réessayer
            </button>
          </p>
        ) : (
          <>
            {items.length > 0 ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {items.map((item) => (
                  <Link
                    key={item.id}
                    to={item.href}
                    className="group relative flex min-w-0 items-center justify-between gap-4 rounded-xl border border-border border-s-[3px] border-s-[#C88A1B] bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#C88A1B]/10 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/20 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-primary group-hover:text-[#DFA642] group-hover:border-primary transition-colors">
                        <FileSpreadsheet className="w-4 h-4" />
                      </div>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                            {item.title}
                          </strong>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.05em] bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]">
                            Action requise
                          </span>
                        </span>
                        <span className="mt-1 block break-words text-xs text-muted-foreground leading-relaxed">
                          {item.description}
                        </span>
                        {item.deadline && (
                          <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A670E] dark:text-[#DFA642] tabular-nums">
                            <Clock className="w-3 h-3" />
                            Échéance : {new Date(item.deadline + 'T12:00:00').toLocaleDateString('fr-MA')}
                          </span>
                        )}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 shrink-0 rounded-lg bg-primary/8 group-hover:bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-primary group-hover:text-primary-foreground transition-colors">
                      <span className="hidden sm:inline">Ouvrir</span>
                      <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#2A7B76]/25 bg-[#2A7B76]/5 p-3.5 text-xs font-medium text-[#1F615D] dark:text-[#7CD3CE]">
                <CheckCircle2 className="w-4 h-4 text-[#2A7B76] shrink-0" />
                <p>{query.data?.message || 'Aucune action en attente identifiée dans vos dossiers.'}</p>
              </div>
            )}

            {query.data?.limited && (
              <p className="mt-3 text-xs text-muted-foreground">
                Vue limitée aux premières actions. Consultez vos modules pour le suivi complet.
              </p>
            )}
          </>
        )}

        {/* Quick Context Links Footer */}
        {quickLinks.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Accès direct
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {quickLinks.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  to={href}
                  className="group inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 hover:bg-primary hover:text-primary-foreground hover:border-primary px-3 py-1.5 text-xs font-semibold text-foreground transition-colors"
                >
                  <Icon className="w-3.5 h-3.5 text-primary group-hover:text-[#DFA642] transition-colors" />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
