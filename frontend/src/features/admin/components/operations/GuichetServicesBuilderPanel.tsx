import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FilePlus2, Power, Trash2 } from 'lucide-react'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'
import { cn } from '@shared/lib/utils'

interface GuichetServiceRow {
  id: number
  name: string
  code: string
  view_name: string
  fee_amount: number
  is_active: boolean
  is_custom: boolean
  description: string
  required_attachments: string[]
  sla_hours: number
  validator_role: string
  requires_motif: boolean
  requests_count: number
}

const fieldCls =
  'mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20'

export default function GuichetServicesBuilderPanel() {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [feeAmount, setFeeAmount] = useState(0)
  const [slaHours, setSlaHours] = useState(48)
  const [validatorRole, setValidatorRole] = useState('scolarite')
  const [attachmentsText, setAttachmentsText] = useState('Copie CIN (PDF/JPG)')
  const [description, setDescription] = useState('')
  const [requiresMotif, setRequiresMotif] = useState(true)
  const [bodyTemplate, setBodyTemplate] = useState(
    "Il est attesté que l'étudiant(e) {{etudiant}} (CNE : {{cne}}), inscrit(e) en {{filiere}} au titre de l'année universitaire {{annee}}, bénéficie du présent document officiel.\n\nMotif / Observation : {{motif}}"
  )
  const [submitting, setSubmitting] = useState(false)

  const query = useQuery({
    queryKey: ['admin-guichet-services'],
    queryFn: () =>
      api.get<{ success: boolean; data: GuichetServiceRow[] }>('/admin/guichet-services').then((r) => r.data.data),
  })

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      const requiredAttachments = attachmentsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      await api.post('/admin/guichet-services', {
        name,
        code: code || undefined,
        fee_amount: feeAmount,
        sla_hours: slaHours,
        validator_role: validatorRole,
        description,
        required_attachments: requiredAttachments,
        requires_motif: requiresMotif,
        custom_body_template: bodyTemplate,
        is_active: true,
      })
      toast.success('Nouveau service créé et immédiatement disponible côté étudiant !')
      setName('')
      setCode('')
      setDescription('')
      void qc.invalidateQueries({ queryKey: ['admin-guichet-services'] })
      void qc.invalidateQueries({ queryKey: ['document-types'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Erreur lors de la création du service.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleToggle(id: number) {
    try {
      await api.patch(`/admin/guichet-services/${id}/toggle`)
      toast.success('Statut du service mis à jour.')
      void qc.invalidateQueries({ queryKey: ['admin-guichet-services'] })
    } catch {
      toast.error('Impossible de modifier ce service.')
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.delete(`/admin/guichet-services/${id}`)
      toast.success('Service supprimé.')
      void qc.invalidateQueries({ queryKey: ['admin-guichet-services'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Suppression impossible.'
      )
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
          <FilePlus2 className="h-4 w-4 text-primary" />
          Créer un nouveau service au Guichet Unique (Zéro-Code)
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium sm:col-span-2">
            Nom du service / document
            <input
              type="text"
              required
              className={fieldCls}
              placeholder="Ex. : Attestation de Classement, Duplicata Carte Étudiant..."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="text-sm font-medium">
            Code interne (auto si vide)
            <input
              type="text"
              className={fieldCls}
              placeholder="ATT_CLASSEMENT"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </label>
          <label className="text-sm font-medium">
            Frais (MAD)
            <input
              type="number"
              min={0}
              className={fieldCls}
              value={feeAmount}
              onChange={(e) => setFeeAmount(Number(e.target.value))}
            />
          </label>
          <label className="text-sm font-medium">
            Délai SLA (heures)
            <input
              type="number"
              min={4}
              max={336}
              className={fieldCls}
              value={slaHours}
              onChange={(e) => setSlaHours(Number(e.target.value))}
            />
          </label>
          <label className="text-sm font-medium">
            Service valideur
            <select
              className={fieldCls}
              value={validatorRole}
              onChange={(e) => setValidatorRole(e.target.value)}
            >
              <option value="scolarite">Scolarité</option>
              <option value="director">Direction</option>
              <option value="department-head">Chef de Département</option>
              <option value="finance-officer">Service Financier</option>
            </select>
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Pièces jointes exigées (séparées par virgule)
            <input
              type="text"
              className={fieldCls}
              placeholder="Copie CIN (PDF/JPG), Reçu paiement"
              value={attachmentsText}
              onChange={(e) => setAttachmentsText(e.target.value)}
            />
          </label>
          <label className="text-sm font-medium">
            Consigne courte affichée à l’étudiant
            <input
              type="text"
              className={fieldCls}
              placeholder="Délivré sous 48h ouvrables..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>

        <label className="mt-4 block text-sm font-medium">
          Corps du PDF automatique (`{'{{etudiant}}'}`, `{'{{cne}}'}`, `{'{{filiere}}'}`, `{'{{annee}}'}`, `{'{{motif}}'}`)
          <textarea
            rows={4}
            className={fieldCls}
            value={bodyTemplate}
            onChange={(e) => setBodyTemplate(e.target.value)}
          />
        </label>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border accent-primary"
              checked={requiresMotif}
              onChange={(e) => setRequiresMotif(e.target.checked)}
            />
            Motif obligatoire côté étudiant
          </label>
          <Button type="submit" isLoading={submitting} leadingIcon={<FilePlus2 className="h-4 w-4" />}>
            Publier au Guichet
          </Button>
        </div>
      </form>

      {/* Catalog List */}
      <div className="grid gap-3 md:grid-cols-2">
        {(query.data ?? []).map((srv) => (
          <div key={srv.id} className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-foreground">{srv.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {srv.code} • SLA {srv.sla_hours}h • {srv.validator_role}
                  </p>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                    srv.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                  )}
                >
                  {srv.is_active ? 'Actif' : 'Inactif'}
                </span>
              </div>
              {srv.description && <p className="mt-2 text-xs text-muted-foreground">{srv.description}</p>}
              {srv.required_attachments.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {srv.required_attachments.map((att) => (
                    <span key={att} className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium">
                      {att}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
              <span className="text-muted-foreground">
                {srv.fee_amount > 0 ? `${srv.fee_amount} MAD` : 'Gratuit'} • {srv.requests_count} demande(s)
              </span>
              <div className="flex gap-1.5">
                <Button variant="outline" size="sm" onClick={() => handleToggle(srv.id)}>
                  <Power className="mr-1 h-3.5 w-3.5" />
                  {srv.is_active ? 'Désactiver' : 'Activer'}
                </Button>
                {srv.requests_count === 0 && (
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(srv.id)} aria-label="Supprimer">
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
