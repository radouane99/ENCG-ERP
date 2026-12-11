import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Award, CheckCircle2, ClipboardCheck, Printer } from 'lucide-react'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'

interface ConventionInvitation {
  reference: string
  company: string
  start_date: string
  end_date: string
  student_name?: string
}

export default function PublicConventionAcceptancePage() {
  const { token } = useParams()
  const [busy, setBusy] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'convention' | 'evaluation'>('convention')

  // Company Mentor Trainee Evaluation Sheet (/20)
  const [mentorName, setMentorName] = useState('')
  const [mentorEmail, setMentorEmail] = useState('')
  const [attendanceScore, setAttendanceScore] = useState(3.5) // /4
  const [technicalScore, setTechnicalScore] = useState(5) // /6
  const [initiativeScore, setInitiativeScore] = useState(4) // /5
  const [deliverablesScore, setDeliverablesScore] = useState(4.5) // /5
  const [appreciation, setAppreciation] = useState('')
  const [evalBusy, setEvalBusy] = useState(false)
  const [evalError, setEvalError] = useState('')
  const [evalSubmitted, setEvalSubmitted] = useState(false)

  const totalScore = Math.round((attendanceScore + technicalScore + initiativeScore + deliverablesScore) * 100) / 100

  async function submitEvaluation() {
    if (!token || evalBusy) return
    setEvalBusy(true)
    setEvalError('')
    try {
      await api.post(`/public/convention-sign/${token}/evaluate`, {
        mentor_name: mentorName.trim(),
        email: mentorEmail.trim(),
        behavior_score: attendanceScore,
        technical_score: technicalScore,
        initiative_score: initiativeScore,
        report_score: deliverablesScore,
        comments: appreciation.trim() || null,
      })
      setEvalSubmitted(true)
    } catch (err: any) {
      setEvalError(
        err?.response?.data?.message ||
          'Enregistrement impossible. Vérifiez que votre email correspond au destinataire officiel de la convention.'
      )
    } finally {
      setEvalBusy(false)
    }
  }

  const query = useQuery({
    queryKey: ['convention-invitation', token],
    retry: false,
    queryFn: () => api.get(`/public/convention-sign/${token}`).then((r) => r.data as ConventionInvitation),
  })

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await api.post(`/public/convention-sign/${token}`, {
        name: fields.get('name'),
        email: fields.get('email'),
        consent: fields.get('consent') === 'on',
      })
      setAccepted(true)
    } catch {
      setError('Acceptation non enregistrée. Vérifiez l’adresse du destinataire et la validité du lien.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen zellige-canvas py-10 px-4 text-foreground">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <ZelligeFrieze height={6} />
        <div className="space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5 border-b border-border pb-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-primary">
              <KhatamStar size={12} className="text-[#C88A1B]" />
              ENCG Fès · Relations Entreprises & Stages
            </p>
            <h1 className="erp-page-title">Portail Entreprise Partenaire</h1>
            <p className="text-xs text-muted-foreground">
              Validation de convention de stage et grille d'évaluation encadrant entreprise pour le jury ENCG Fès.
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-muted/60 border border-border w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('convention')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'convention' ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Convention de stage
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('evaluation')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'evaluation' ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Évaluation Stagiaire (/20)
            </button>
          </div>

          {activeTab === 'convention' ? (
            accepted ? (
              <div role="status" className="rounded-xl border border-[#2A7B76]/30 bg-[#2A7B76]/10 p-4 text-sm text-[#1F615D] dark:text-[#7CD3CE] flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Votre acceptation a été enregistrée.</p>
                  <p className="text-xs mt-0.5">Ce lien ne peut plus être réutilisé. Vous pouvez également préparer la fiche d'évaluation stagiaire dans le second onglet.</p>
                </div>
              </div>
            ) : query.isPending ? (
              <p role="status" className="text-sm text-muted-foreground">Vérification de l’invitation…</p>
            ) : query.isError ? (
              <p role="alert" className="text-sm text-destructive">
                Cette invitation est expirée, annulée, déjà utilisée ou introuvable. Contactez le service des stages de l'ENCG Fès.
              </p>
            ) : (
              query.data && (
                <>
                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-muted/40 border border-border p-4 text-sm">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Référence</dt>
                      <dd className="break-all font-mono font-semibold text-foreground mt-0.5">{query.data.reference}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Entreprise</dt>
                      <dd className="font-semibold text-foreground mt-0.5">{query.data.company}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Période</dt>
                      <dd className="font-semibold text-foreground tabular-nums mt-0.5">
                        {query.data.start_date} → {query.data.end_date}
                      </dd>
                    </div>
                  </dl>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Renseignez le contact destinataire de l’invitation. L’acceptation enregistrée atteste l’accord de l’entreprise d’accueil pour la mise en place du stage.
                  </p>

                  <form onSubmit={accept} className="space-y-4">
                    {error && (
                      <p role="alert" className="text-xs font-semibold text-destructive">
                        {error}
                      </p>
                    )}
                    <label className="block text-xs font-semibold text-foreground">
                      Nom du représentant
                      <input
                        className="mt-1.5 w-full border border-border bg-background p-2.5 text-sm rounded-[var(--control-radius)]"
                        name="name"
                        required
                        minLength={3}
                        maxLength={150}
                      />
                    </label>
                    <label className="block text-xs font-semibold text-foreground">
                      Email du destinataire
                      <input
                        className="mt-1.5 w-full border border-border bg-background p-2.5 text-sm rounded-[var(--control-radius)]"
                        name="email"
                        type="email"
                        required
                        maxLength={255}
                      />
                    </label>
                    <label className="flex items-start gap-2.5 text-xs text-foreground leading-relaxed">
                      <input className="mt-0.5" name="consent" type="checkbox" required />
                      Je représente l’entreprise d’accueil et confirme son accord pour cette convention de stage ENCG Fès.
                    </label>
                    <Button type="submit" isLoading={busy}>
                      Enregistrer l’acceptation
                    </Button>
                  </form>
                </>
              )
            )
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between p-4 rounded-xl bg-muted/40 border border-border">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">
                    Note Globale Entreprise (Barème Jury ENCG)
                  </span>
                  <div className="text-2xl font-bold text-primary tabular-nums mt-0.5">
                    {totalScore.toFixed(2)} <span className="text-sm font-medium text-muted-foreground">/ 20</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-secondary transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#DFA642]" />
                  Imprimer / PDF
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {evalError && (
                  <p role="alert" className="sm:col-span-2 text-xs font-semibold text-destructive">
                    {evalError}
                  </p>
                )}

                <label className="block text-xs font-semibold text-foreground">
                  Nom & Fonction de l’encadrant entreprise
                  <input
                    type="text"
                    value={mentorName}
                    onChange={(e) => setMentorName(e.target.value)}
                    placeholder="Ex : M. Karim Benali — Contrôle de Gestion"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-semibold text-foreground">
                  Email officiel du destinataire (vérification)
                  <input
                    type="email"
                    value={mentorEmail}
                    onChange={(e) => setMentorEmail(e.target.value)}
                    placeholder="contact@entreprise.ma"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-semibold text-foreground">
                  Assiduité & Ponctualité (/4)
                  <input
                    type="number"
                    min={0}
                    max={4}
                    step={0.5}
                    value={attendanceScore}
                    onChange={(e) => setAttendanceScore(Math.max(0, Math.min(4, Number(e.target.value))))}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums"
                  />
                </label>

                <label className="block text-xs font-semibold text-foreground">
                  Compétences Techniques & Méthode (/6)
                  <input
                    type="number"
                    min={0}
                    max={6}
                    step={0.5}
                    value={technicalScore}
                    onChange={(e) => setTechnicalScore(Math.max(0, Math.min(6, Number(e.target.value))))}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums"
                  />
                </label>

                <label className="block text-xs font-semibold text-foreground">
                  Initiative & Intégration en Équipe (/5)
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.5}
                    value={initiativeScore}
                    onChange={(e) => setInitiativeScore(Math.max(0, Math.min(5, Number(e.target.value))))}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums"
                  />
                </label>

                <label className="block text-xs font-semibold text-foreground">
                  Qualité des Livrables & Rapport (/5)
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.5}
                    value={deliverablesScore}
                    onChange={(e) => setDeliverablesScore(Math.max(0, Math.min(5, Number(e.target.value))))}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tabular-nums"
                  />
                </label>

                <label className="block text-xs font-semibold text-foreground sm:col-span-2">
                  Appréciation générale pour le Jury PFE / Stage
                  <textarea
                    rows={3}
                    value={appreciation}
                    onChange={(e) => setAppreciation(e.target.value)}
                    placeholder="Points forts, axes d'amélioration et recommandation éventuelle..."
                    className="mt-1 w-full rounded-lg border border-border bg-background p-3 text-sm font-normal"
                  />
                </label>
              </div>

              {evalSubmitted ? (
                <div role="status" className="rounded-xl border border-[#2A7B76]/30 bg-[#2A7B76]/10 p-4 text-xs font-semibold text-[#1F615D] dark:text-[#7CD3CE] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Grille d’évaluation enregistrée en base ({totalScore.toFixed(2)}/20) pour le jury ENCG Fès. Vous pouvez aussi imprimer un exemplaire PDF.
                </div>
              ) : (
                <Button
                  type="button"
                  isLoading={evalBusy}
                  onClick={() => void submitEvaluation()}
                  disabled={mentorName.trim().length < 3 || !mentorEmail.includes('@')}
                >
                  Enregistrer l’évaluation ({totalScore.toFixed(2)}/20)
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
