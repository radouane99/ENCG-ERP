import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Search,
  Send,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '@shared/lib/api'
import { useAuthStore } from '@/stores/authStore'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'

interface JobOffer {
  id: number
  title: string
  company?: string
  company_name?: string
  location?: string
  city?: string
  type?: string
  contract_type?: string
  domain?: string
  filiere?: string
  description?: string
  salary?: string
  duration?: string
  deadline?: string
  apply_url?: string
  contact_email?: string
  tags?: string[]
  created_at?: string
}

const SPECIALTY_FILTERS = ['Toutes', 'GFC', 'MACG', 'MCI', 'MRH', 'MLOG', 'Audit & Finance']

export default function StudentCareersPage() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [specialty, setSpecialty] = useState('Toutes')
  const [contractFilter, setContractFilter] = useState<'all' | 'pfe' | 'pfa' | 'emploi'>('all')
  const [savedIds, setSavedIds] = useState<number[]>([])
  const [selectedOffer, setSelectedOffer] = useState<JobOffer | null>(null)
  const [coverNote, setCoverNote] = useState('')

  const { data: offersPayload, isLoading } = useQuery<{ offers: JobOffer[]; appliedIds: number[] }>({
    queryKey: ['student-job-offers'],
    queryFn: async () => {
      const res = await api.get('/student-portal/job-offers')
      const list = res.data?.data ?? res.data ?? []
      const applied = Array.isArray(res.data?.applied_offer_ids) ? res.data.applied_offer_ids.map(Number) : []
      return {
        offers: Array.isArray(list) ? list : [],
        appliedIds: applied,
      }
    },
    staleTime: 60000,
  })

  const offers = useMemo(() => offersPayload?.offers ?? [], [offersPayload])
  const appliedIds = offersPayload?.appliedIds ?? []

  const applyMutation = useMutation({
    mutationFn: async ({ offerId, note }: { offerId: number; note: string }) => {
      const res = await api.post(`/student-portal/job-offers/${offerId}/apply`, {
        cover_note: note.trim() || null,
      })
      return res.data
    },
    onSuccess: (res) => {
      toast.success(res?.message || `Candidature enregistrée pour « ${selectedOffer?.title ?? 'cette offre'} ».`)
      void queryClient.invalidateQueries({ queryKey: ['student-job-offers'] })
      setSelectedOffer(null)
      setCoverNote('')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’enregistrer votre candidature.')
    },
  })

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return offers.filter((offer) => {
      const title = (offer.title || '').toLowerCase()
      const company = (offer.company || offer.company_name || '').toLowerCase()
      const desc = (offer.description || '').toLowerCase()
      const tags = Array.isArray(offer.tags) ? offer.tags.join(' ').toLowerCase() : ''
      const kind = (offer.type || offer.contract_type || '').toLowerCase()

      if (q && !`${title} ${company} ${desc} ${tags}`.includes(q)) return false
      if (specialty !== 'Toutes' && !`${title} ${desc} ${tags} ${offer.domain || ''} ${offer.filiere || ''}`.toLowerCase().includes(specialty.toLowerCase())) {
        return false
      }
      if (contractFilter === 'pfe' && !kind.includes('pfe')) return false
      if (contractFilter === 'pfa' && !kind.includes('pfa') && !kind.includes('stage')) return false
      if (contractFilter === 'emploi' && !kind.includes('cdi') && !kind.includes('emploi') && !kind.includes('cdd')) return false
      return true
    })
  }, [offers, search, specialty, contractFilter])

  const toggleSave = (id: number) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleApply = () => {
    if (!selectedOffer || applyMutation.isPending) return
    applyMutation.mutate({ offerId: selectedOffer.id, note: coverNote })
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />
        <div className="relative z-10 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.09em] bg-white/10 text-[#DFA642] border border-white/15">
              <KhatamStar size={11} className="text-[#DFA642]" />
              Career Center & Relations Entreprises · ENCG Fès
            </div>
            <h1 className="erp-page-title text-white">
              Carrières, Offres de Stages PFE/PFA & Emploi
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
              Explorez les opportunités partenaires de l'ENCG Fès filtrées par spécialité et générez ensuite votre convention officielle de stage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/student/portfolio"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#DFA642]" />
              Mon Portfolio & CV
            </Link>
            <Link
              to="/student/internships"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] text-xs font-semibold transition-colors"
            >
              Mes Conventions de Stage →
            </Link>
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-card erp-surface rounded-2xl border border-border p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par poste, entreprise, compétence (Audit, Marketing, Supply Chain...)"
              className="w-full h-10 ps-9 pe-3 rounded-lg border border-border bg-background text-sm text-foreground"
            />
          </div>
          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-muted/60 border border-border self-start">
            {([
              { id: 'all', label: 'Tout' },
              { id: 'pfe', label: 'Stage PFE' },
              { id: 'pfa', label: 'Stage PFA' },
              { id: 'emploi', label: '1er Emploi' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setContractFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  contractFilter === tab.id ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Spécialité :</span>
          {SPECIALTY_FILTERS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpecialty(sp)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                specialty === sp
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted/40 text-foreground border-border hover:bg-muted'
              }`}
            >
              {sp}
            </button>
          ))}
        </div>
      </div>

      {/* Offers Grid */}
      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Chargement des offres partenaires…</div>
      ) : filteredOffers.length === 0 ? (
        <div className="bg-card erp-surface rounded-2xl border border-border p-10 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-muted-foreground/60 mx-auto" />
          <h2 className="text-base font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
            Aucune offre ne correspond à vos filtres actuels
          </h2>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Élargissez votre recherche ou déposez directement une convention personnalisée depuis l'espace Stages & PFE si vous avez déjà trouvé votre entreprise d'accueil.
          </p>
          <div className="pt-2">
            <Link
              to="/student/internships"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-secondary transition-colors"
            >
              Déposer ma convention de stage →
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOffers.map((offer) => {
            const isSaved = savedIds.includes(offer.id)
            const isApplied = appliedIds.includes(offer.id)
            const company = offer.company || offer.company_name || 'Entreprise Partenaire ENCG'
            const city = offer.location || offer.city || 'Fès / Casablanca'
            const kind = offer.type || offer.contract_type || 'Stage PFE'
            return (
              <article
                key={offer.id}
                className="bg-card erp-surface rounded-2xl border border-border p-5 flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25">
                      {kind}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSave(offer.id)}
                      aria-label="Enregistrer l'offre"
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-[#C88A1B]/12 border-[#C88A1B]/30 text-[#9A670E] dark:text-[#DFA642]'
                          : 'bg-muted/40 border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-foreground leading-snug" style={{ fontFamily: 'var(--font-academic)' }}>
                      {offer.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-1.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Building2 className="w-3.5 h-3.5 text-primary" /> {company}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#A31F24]" /> {city}
                      </span>
                      {offer.duration && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" /> {offer.duration}
                        </span>
                      )}
                    </div>
                  </div>

                  {offer.description && (
                    <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                      {offer.description}
                    </p>
                  )}

                  {Array.isArray(offer.tags) && offer.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {offer.tags.slice(0, 4).map((tag) => (
                        <span key={tag} className="px-2 py-0.5 rounded bg-muted text-muted-foreground text-[10px] font-semibold">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-border/80 flex items-center justify-between gap-2">
                  {offer.apply_url ? (
                    <a
                      href={offer.apply_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Site entreprise <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">Candidature via Portail ENCG</span>
                  )}

                  {isApplied ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Postulé
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedOffer(offer)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-secondary text-primary-foreground text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 text-[#DFA642]" />
                      Postuler 1-Clic
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* 1-Click Application Modal */}
      {selectedOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1F3F]/70 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg overflow-hidden shadow-lg">
            <ZelligeFrieze height={4} />
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-primary">Candidature Rapide ENCG Fès</span>
                <h3 className="text-base font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
                  {selectedOffer.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border text-xs space-y-1">
                <p className="font-semibold text-foreground">Candidat : {user?.name || 'Étudiant ENCG'}</p>
                <p className="text-muted-foreground">CV & Portfolio ENCG Fès joints automatiquement à la candidature.</p>
              </div>
              <label className="block space-y-1.5 text-xs font-semibold text-foreground">
                Message de motivation (optionnel)
                <textarea
                  rows={4}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  placeholder="Présentez brièvement votre spécialité, votre disponibilité et votre intérêt pour cette mission..."
                  className="w-full rounded-lg border border-border bg-background p-3 text-sm font-normal text-foreground"
                />
              </label>
            </div>
            <div className="p-4 border-t border-border bg-muted/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                className="px-4 py-2 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={applyMutation.isPending}
                onClick={handleApply}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-secondary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 text-[#DFA642]" />
                {applyMutation.isPending ? 'Envoi en cours…' : 'Envoyer ma candidature'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
