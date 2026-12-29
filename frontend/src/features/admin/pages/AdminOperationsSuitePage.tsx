import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  FilePlus2,
  FileSignature,
  FileText,
  Megaphone,
  Rocket,
  SlidersHorizontal,
} from 'lucide-react'
import PageHeader from '@shared/components/layout/PageHeader'
import { cn } from '@shared/lib/utils'
import DelegationsPanel from '../components/operations/DelegationsPanel'
import OfficialTemplatesPanel from '../components/operations/OfficialTemplatesPanel'
import TargetedAnnouncementsPanel from '../components/operations/TargetedAnnouncementsPanel'
import GuichetServicesBuilderPanel from '../components/operations/GuichetServicesBuilderPanel'
import RentreeChecklistPanel from '../components/operations/RentreeChecklistPanel'

export type OperationsTabKey =
  | 'delegations'
  | 'templates'
  | 'announcements'
  | 'guichet'
  | 'rentree'

const TABS: Array<{ key: OperationsTabKey; label: string; icon: React.ElementType }> = [
  { key: 'delegations', label: 'Délégations Signature', icon: FileSignature },
  { key: 'templates', label: 'Textes Emails & PDF', icon: FileText },
  { key: 'announcements', label: 'Annonces Ciblées', icon: Megaphone },
  { key: 'guichet', label: 'Services Guichet', icon: FilePlus2 },
  { key: 'rentree', label: 'Checklist Rentrée', icon: Rocket },
]

export default function AdminOperationsSuitePage({
  defaultTab = 'delegations',
}: {
  defaultTab?: OperationsTabKey
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramTab = searchParams.get('tab') as OperationsTabKey | null
  const [activeTab, setActiveTab] = useState<OperationsTabKey>(
    paramTab && TABS.some((t) => t.key === paramTab) ? paramTab : defaultTab
  )

  useEffect(() => {
    if (paramTab && TABS.some((t) => t.key === paramTab)) {
      setActiveTab(paramTab)
    } else {
      setActiveTab(defaultTab)
    }
  }, [defaultTab, paramTab])

  function selectTab(next: OperationsTabKey) {
    setActiveTab(next)
    setSearchParams({ tab: next }, { replace: true })
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="relative overflow-hidden rounded-2xl border border-[#1E3A5F]/20 bg-gradient-to-br from-[#0F2744] via-[#1B3A5C] to-[#0D2137] p-6 text-white shadow-lg">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 text-xs font-semibold tracking-wide text-[#F5DC8B]">
              <Rocket className="h-3.5 w-3.5" />
              SUITE OPÉRATIONNELLE PRO • ADMIN-ONLY
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight md:text-3xl">
              Centre d’Opérations Zéro-Code — ENCG Fès
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-white/80">
              Délégations de signature temporaires, éditeur de textes Emails/PDF, annonces ciblées
              avec accusé de lecture, création dynamique de services Guichet et Checklist de Rentrée.
            </p>
          </div>
          <Link
            to="/admin/workflow-policies"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#F5DC8B]" />
            Règles & Seuils Workflows
          </Link>
        </div>
      </div>

      <PageHeader
        title="Outils pratiques de direction & scolarité"
        subtitle="Accès strictement réservé à la Direction Générale et aux Administrateurs."
      />

      {/* Horizontal Tab Bar */}
      <div
        role="tablist"
        aria-label="Modules de la suite opérationnelle"
        className="flex flex-row gap-2 overflow-x-auto pb-1"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => selectTab(tab.key)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition',
                isActive
                  ? 'border-primary bg-primary text-primary-foreground shadow-md'
                  : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted/40'
              )}
            >
              <Icon className={cn('h-4 w-4', isActive ? 'text-[#F5DC8B]' : 'text-primary')} />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Active Panel */}
      <div>
        {activeTab === 'delegations' && <DelegationsPanel />}
        {activeTab === 'templates' && <OfficialTemplatesPanel />}
        {activeTab === 'announcements' && <TargetedAnnouncementsPanel />}
        {activeTab === 'guichet' && <GuichetServicesBuilderPanel />}
        {activeTab === 'rentree' && <RentreeChecklistPanel />}
      </div>
    </div>
  )
}
