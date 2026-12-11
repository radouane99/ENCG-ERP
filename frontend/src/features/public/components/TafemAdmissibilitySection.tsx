import { useState } from 'react'
import { Search } from 'lucide-react'
import api from '@shared/lib/api'
import { errorMessage } from '@features/admissions/api/workflow'
import { statusLabels } from '@features/admissions/model/workflow'
import { useAdmissionCalendar } from '../api/useAdmissionCalendar'

export default function TafemAdmissibilitySection({ isRtl = false }: { isRtl?: boolean }) {
  const calendar = useAdmissionCalendar()
  const [selected, setSelected] = useState('')
  const [cne, setCne] = useState('')
  const [cin, setCin] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const active = calendar.isError
    ? []
    : calendar.data?.campaigns.filter((campaign) => campaign.state === 'open') || []
  if (!active.length) return null
  const campaignId = selected || String(active[0].id)

  return (
    <section
      id="resultats-tafem"
      dir={isRtl ? 'rtl' : 'ltr'}
      className="mx-auto max-w-7xl px-4 sm:px-6 py-6"
    >
      <div className="portal-surface p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="portal-icon">
            <Search className="h-4 w-4" />
          </span>
          <h2 className="portal-heading">
            {isRtl ? 'الاستعلام عن القبول' : 'Consulter mon admissibilité TAFEM / CNAEM'}
          </h2>
        </div>

        <p className="mt-3 text-sm leading-6 text-[var(--portal-ink-muted)]">
          Saisissez les deux identifiants. Les documents et informations personnelles restent dans
          votre espace sécurisé.
        </p>

        <form
          className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            try {
              const r = await api.post('/public/admissions/admissibility', {
                cne,
                cin,
                campaign_id: Number(campaignId),
              })
              setMessage(
                r.data.found
                  ? `${statusLabels[r.data.eligibility] || 'Résultat disponible'}. ${r.data.message}`
                  : r.data.message
              )
            } catch (err) {
              setMessage(errorMessage(err))
            } finally {
              setBusy(false)
            }
          }}
        >
          <label htmlFor="tafem-session" className="text-sm font-medium text-[var(--portal-ink)]">
            Session
            <select
              id="tafem-session"
              name="campaign_id"
              aria-label="Session admissibilité"
              value={campaignId}
              onChange={(event) => {
                setSelected(event.target.value)
                setMessage('')
              }}
              className="portal-input mt-1.5"
            >
              {active.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>
                  {campaign.name}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="tafem-cne" className="text-sm font-medium text-[var(--portal-ink)]">
            Code Massar
            <input
              id="tafem-cne"
              name="cne"
              required
              value={cne}
              onChange={(e) => setCne(e.target.value.toUpperCase())}
              className="portal-input mt-1.5"
            />
          </label>

          <label htmlFor="tafem-cin" className="text-sm font-medium text-[var(--portal-ink)]">
            Numéro CNIE
            <input
              id="tafem-cin"
              name="cin"
              required
              value={cin}
              onChange={(e) => setCin(e.target.value.toUpperCase())}
              className="portal-input mt-1.5"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="portal-action portal-action-primary w-full disabled:opacity-65"
          >
            {busy ? 'Recherche…' : 'Vérifier'}
          </button>
        </form>

        {message && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-[var(--portal-line)] bg-[var(--portal-tint)] p-4 text-sm text-[var(--portal-ink)]"
          >
            {message}
          </p>
        )}

        <a
          href={`/inscription?campaign_id=${campaignId}`}
          className="mt-5 inline-flex min-h-10 items-center text-sm font-semibold text-[#13294B] dark:text-blue-300 underline underline-offset-4 hover:text-[var(--portal-crimson)]"
        >
          Activer mon dossier ou me connecter
        </a>
      </div>
    </section>
  )
}
