import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Download,
  FileSpreadsheet,
  GraduationCap,
  RefreshCw,
  ShieldCheck,
  Stamp,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '@shared/lib/api'
import { useAuthStore } from '@/stores/authStore'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@shared/components/ui/Table'

const IGR_RATE = 0.17

interface VacataireRow {
  id: number
  name: string
  cin?: string
  rib?: string
  authorization_doc?: string
  diploma_doc?: string
  cin_doc?: string
  hours?: number
  hourly_rate?: number
  gross?: number
  igr?: number
  net?: number
}

export default function HrOfficerDashboard() {
  const { user } = useAuthStore()

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['hr-officer-dashboard'],
    staleTime: 60_000,
    queryFn: async () => {
      const [dashRes, parapheurRes, vacRes, payrollRes] = await Promise.allSettled([
        api.get('/dashboard/stats'),
        api.get('/parapheur/counters'),
        api.get('/vacataires'),
        api.get('/hr/vacataires/payroll'),
      ])
      const vacRaw = vacRes.status === 'fulfilled' ? (vacRes.value.data?.data ?? vacRes.value.data ?? []) : []
      const payrollRaw = payrollRes.status === 'fulfilled' ? (payrollRes.value.data?.data ?? payrollRes.value.data ?? []) : []
      return {
        dashboard: dashRes.status === 'fulfilled' ? dashRes.value.data?.data ?? {} : {},
        parapheur: parapheurRes.status === 'fulfilled' ? parapheurRes.value.data?.data ?? parapheurRes.value.data ?? {} : {},
        vacataires: Array.isArray(vacRaw) ? vacRaw : [],
        payroll: Array.isArray(payrollRaw) ? payrollRaw : [],
      }
    },
  })

  const permanentsCount = Number(data?.dashboard?.permanentsCount ?? 0)
  const vacatairesCount = Number(data?.dashboard?.vacatairesCount ?? data?.vacataires?.length ?? 0)
  const pendingParapheur = Number(data?.parapheur?.pending ?? data?.parapheur?.pending_direction ?? 0)

  // Merge vacataire payroll & dossier completeness
  const rows: VacataireRow[] = (data?.payroll?.length ? data.payroll : data?.vacataires ?? []).map((item: any) => {
    const hours = Number(item.hours ?? item.total_hours ?? item.hours_worked ?? 0)
    const rate = Number(item.hourly_rate ?? item.rate ?? 300)
    const gross = Number(item.gross ?? item.gross_amount ?? hours * rate)
    const igr = Number(item.igr ?? item.igr_amount ?? Math.round(gross * IGR_RATE * 100) / 100)
    const net = Number(item.net ?? item.net_amount ?? Math.round((gross - igr) * 100) / 100)
    return {
      id: item.id,
      name: item.name || item.full_name || `${item.first_name ?? ''} ${item.last_name ?? ''}`.trim() || `Vacataire #${item.id}`,
      cin: item.cin || item.national_id || '',
      rib: item.rib || item.bank_rib || '',
      authorization_doc: item.authorization_doc || item.employer_authorization_path || '',
      diploma_doc: item.diploma_doc || item.diploma_path || '',
      cin_doc: item.cin_doc || item.cin_path || (item.cin ? 'ok' : ''),
      hours,
      hourly_rate: rate,
      gross,
      igr,
      net,
    }
  })

  const totalGross = rows.reduce((sum, r) => sum + (r.gross ?? 0), 0)
  const totalIgr = rows.reduce((sum, r) => sum + (r.igr ?? 0), 0)
  const totalNet = rows.reduce((sum, r) => sum + (r.net ?? 0), 0)

  const getDossierProgress = (r: VacataireRow) => {
    const checks = [Boolean(r.rib), Boolean(r.authorization_doc), Boolean(r.diploma_doc), Boolean(r.cin || r.cin_doc)]
    const done = checks.filter(Boolean).length
    return { done, total: 4, complete: done === 4 }
  }

  const exportLiquidationCsv = () => {
    const headers = ['Nom & Prénom', 'CIN', 'RIB', 'Heures', 'Taux (MAD)', 'Montant Brut (MAD)', 'IGR 17% CGI Art. 73-II-F (MAD)', 'Net à Payer (MAD)', 'Dossier RH']
    const csvRows = [
      headers.join(';'),
      ...rows.map((r) => {
        const prog = getDossierProgress(r)
        return [
          `"${r.name.replace(/"/g, '""')}"`,
          `"${r.cin || 'Non renseigné'}"`,
          `"${r.rib || 'Manquant'}"`,
          r.hours ?? 0,
          r.hourly_rate ?? 0,
          (r.gross ?? 0).toFixed(2),
          (r.igr ?? 0).toFixed(2),
          (r.net ?? 0).toFixed(2),
          `${prog.done}/4`,
        ].join(';')
      }),
    ]
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `bordereau_liquidation_vacataires_encg_fes_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Bordereau global de liquidation (CGI 17%) exporté en CSV/Excel.')
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />
        <div className="relative z-10 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.09em] bg-white/10 text-[#DFA642] border border-white/15">
              <KhatamStar size={11} className="text-[#DFA642]" />
              Ressources Humaines & Paie Vacataires · CGI Art. 73-II-F
            </div>
            <h1 className="erp-page-title text-white">
              Pilotage RH, Contrats & Liquidation Vacations
            </h1>
            <p className="text-xs sm:text-sm text-white/80">
              {user?.name || 'Responsable RH'} — Ségrégation statutaire Permanent / Vacataire, contrôle pièces RH et retenue libératoire IGR 17 %.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Actualiser
            </button>
            <button
              type="button"
              onClick={exportLiquidationCsv}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Bordereau Trésorerie (Excel/CSV)
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#133A72]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Professeurs Permanents</span>
            <GraduationCap className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2">{permanentsCount}</div>
          <Link to="/professors" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Annuaire corps enseignant →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#2A7B76]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Enseignants Vacataires</span>
            <UserCheck className="w-4 h-4 text-[#2A7B76]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums mt-2">{vacatairesCount}</div>
          <Link to="/hr/vacataires" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Contrats & décomptes →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#C88A1B]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Parapheur RH en Attente</span>
            <Stamp className="w-4 h-4 text-[#C88A1B]" />
          </div>
          <div className="text-2xl sm:text-[28px] font-bold text-[#9A670E] dark:text-[#DFA642] tabular-nums mt-2">{pendingParapheur}</div>
          <Link to="/admin/parapheur" className="text-xs font-semibold text-primary hover:underline mt-2 inline-block">
            Ouvrir le parapheur →
          </Link>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#A31F24]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Net Vacations (Après IGR 17%)</span>
            <FileSpreadsheet className="w-4 h-4 text-[#A31F24]" />
          </div>
          <div className="text-2xl sm:text-[26px] font-bold text-foreground tabular-nums mt-2">
            {totalNet.toLocaleString('fr-MA')} <span className="text-xs font-medium text-muted-foreground">MAD</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1.5 tabular-nums">
            Brut : {totalGross.toLocaleString('fr-MA')} · IGR 17% : {totalIgr.toLocaleString('fr-MA')} MAD
          </p>
        </div>
      </div>

      {/* Quick HR Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/hr/vacataires" className="flex items-center justify-between p-4 rounded-xl bg-card erp-surface border border-border hover:border-primary/40 transition-colors">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#2A7B76]" />
            <div>
              <div className="text-xs font-semibold text-foreground">Gestion des Vacataires & Contrats</div>
              <div className="text-[11px] text-muted-foreground">Pièces obligatoires, contrats PDF & paiements</div>
            </div>
          </div>
        </Link>
        <Link to="/admin/parapheur" className="flex items-center justify-between p-4 rounded-xl bg-card erp-surface border border-border hover:border-primary/40 transition-colors">
          <div className="flex items-center gap-3">
            <Stamp className="w-5 h-5 text-[#C88A1B]" />
            <div>
              <div className="text-xs font-semibold text-foreground">Parapheur Électronique (3 Niveaux)</div>
              <div className="text-[11px] text-muted-foreground">Attestations, ordres de mission & signatures</div>
            </div>
          </div>
        </Link>
        <Link to="/admin/professor-availability" className="flex items-center justify-between p-4 rounded-xl bg-card erp-surface border border-border hover:border-primary/40 transition-colors">
          <div className="flex items-center gap-3">
            <Clock3 className="w-5 h-5 text-primary" />
            <div>
              <div className="text-xs font-semibold text-foreground">Disponibilités & Congés Enseignants</div>
              <div className="text-[11px] text-muted-foreground">Vœux horaires et autorisations d'absence</div>
            </div>
          </div>
        </Link>
      </div>

      {/* Bordereau Global de Liquidation & Contrôle Dossier RH */}
      <div className="bg-card erp-surface rounded-2xl border border-border overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
              État de Liquidation des Vacations & Conformité Dossiers (RIB, Autorisation, Diplôme, CIN)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Vérification des 4 pièces légales requises avant transmission à la Trésorerie · Retenue IGR stricte de 17 % (CGI Art. 73-II-F).
            </p>
          </div>
          <button
            type="button"
            onClick={exportLiquidationCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-secondary transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#DFA642]" />
            Exporter CSV Trésorerie
          </button>
        </div>

        {/* Mobile Cards View (< 768px) */}
        <div className="md:hidden divide-y divide-border">
          {rows.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              Aucun état de vacation enregistré pour la période en cours.
            </div>
          ) : (
            rows.slice(0, 15).map((r) => {
              const prog = getDossierProgress(r)
              return (
                <div key={r.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground truncate">{r.name}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">
                        {r.cin || 'CIN non renseignée'} · {r.hours ?? 0}h
                      </div>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        prog.complete
                          ? 'bg-[#2A7B76]/10 text-[#1F615D] border-[#2A7B76]/25 dark:text-[#66C7C1]'
                          : 'bg-[#C88A1B]/12 text-[#9A670E] border-[#C88A1B]/25 dark:text-[#DFA642]'
                      }`}
                    >
                      {prog.complete ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                      {prog.done}/4
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-2.5 text-[11px] tabular-nums">
                    <div>
                      <span className="text-muted-foreground block">Brut</span>
                      <span className="font-semibold">{(r.gross ?? 0).toLocaleString('fr-MA')}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">IGR 17%</span>
                      <span className="font-semibold text-[#A31F24] dark:text-[#E57376]">
                        {(r.igr ?? 0).toLocaleString('fr-MA')}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Net MAD</span>
                      <span className="font-bold text-[#1F615D] dark:text-[#66C7C1]">
                        {(r.net ?? 0).toLocaleString('fr-MA')}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Enseignant Vacataire</TableHead>
              <TableHead>Dossier RH (4 pièces)</TableHead>
              <TableHead className="text-end">Heures</TableHead>
              <TableHead className="text-end">Brut (MAD)</TableHead>
              <TableHead className="text-end">IGR 17% (MAD)</TableHead>
              <TableHead className="text-end">Net à Payer (MAD)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                  Aucun état de vacation enregistré pour la période en cours.
                </TableCell>
              </TableRow>
            ) : (
              rows.slice(0, 15).map((r) => {
                const prog = getDossierProgress(r)
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="font-semibold text-foreground">{r.name}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{r.cin || 'CIN non renseignée'}</div>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          prog.complete
                            ? 'bg-[#2A7B76]/10 text-[#1F615D] border-[#2A7B76]/25 dark:text-[#66C7C1]'
                            : 'bg-[#C88A1B]/12 text-[#9A670E] border-[#C88A1B]/25 dark:text-[#DFA642]'
                        }`}
                      >
                        {prog.complete ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                        {prog.done}/4 pièces
                      </span>
                    </TableCell>
                    <TableCell className="text-end font-semibold">{r.hours ?? 0}h</TableCell>
                    <TableCell className="text-end">{(r.gross ?? 0).toLocaleString('fr-MA')}</TableCell>
                    <TableCell className="text-end text-[#A31F24] dark:text-[#E57376]">{(r.igr ?? 0).toLocaleString('fr-MA')}</TableCell>
                    <TableCell className="text-end font-bold text-[#1F615D] dark:text-[#66C7C1]">{(r.net ?? 0).toLocaleString('fr-MA')}</TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  )
}
