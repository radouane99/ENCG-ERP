import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Download,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  CalendarDays,
  BookOpen,
  GraduationCap,
  TrendingUp,
  Award,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  MapPin,
  Users,
  FileText,
} from 'lucide-react';
import { cn } from '@shared/lib/utils';
import { useQuery } from '@tanstack/react-query';
import api from '@/shared/lib/api';
import { useAuthStore } from '@stores/authStore';
import { openAuthenticatedUrl } from '@shared/lib/documentAccess';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import { toast } from 'sonner';

type WorkloadTab = 'annual' | 'monthly' | 'weekly' | 'modules';

export default function ProfessorWorkloadPage() {
  const { user, hasRole } = useAuthStore();
  const [activeTab, setActiveTab] = useState<WorkloadTab>('annual');
  const [adminSimulatedRole, setAdminSimulatedRole] = useState<'auto' | 'permanent' | 'vacataire'>('auto');
  const detailsSectionRef = useRef<HTMLDivElement>(null);

  const { data: workloadData, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['professor-workload'],
    queryFn: async () => {
      const res = await api.get('/professor-portal/workload');
      return res.data?.data ?? null;
    },
  });

  const isVacataireDetected =
    hasRole('vacataire') ||
    (user?.roles && Array.isArray(user.roles) && user.roles.includes('vacataire')) ||
    Boolean(workloadData?.is_vacataire);

  const isAdminOrHead = hasRole('super-admin') || hasRole('admin') || hasRole('department-head');

  const isVacataire =
    isAdminOrHead && adminSimulatedRole !== 'auto'
      ? adminSimulatedRole === 'vacataire'
      : isVacataireDetected;

  const jumpToTab = (tab: WorkloadTab) => {
    setActiveTab(tab);
    detailsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDownloadWorkloadPdf = () => {
    openAuthenticatedUrl('/api/professor-portal/workload-pdf');
    toast.success(
      isVacataire
        ? 'Téléchargement du Bordereau de Vacation Officiel & Décompte pour Paiement.'
        : 'Téléchargement de l’Attestation de Service Fait & Bordereau Pédagogique.'
    );
  };

  const handleDownloadAnnualActivityPdf = () => {
    openAuthenticatedUrl('/api/professor-portal/annual-activity-report/pdf');
    toast.success('Téléchargement du Bilan Annuel d’Activité Universitaire (Dossier CNU / MESRSFC).');
  };

  // Loading Skeleton
  if (isLoading) {
    return (
      <div className="space-y-5 font-sans p-1 animate-pulse text-foreground">
        <div className="h-44 bg-muted rounded-2xl w-full" />
        <div className="h-36 bg-muted rounded-2xl w-full" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-muted rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  // Error / Empty State
  if (isError || !workloadData) {
    return (
      <div className="rounded-2xl bg-card border border-border p-8 sm:p-12 text-center space-y-4 max-w-xl mx-auto my-8">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Aucune donnée de charge d'enseignement</h2>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Aucun profil enseignant ou créneau d'enseignement n'a été trouvé pour votre compte.
        </p>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Réessayer
        </button>
      </div>
    );
  }

  const w = workloadData;
  const hoursDone = Math.max(0, Number(w.hours_done ?? 0));
  const statutoryHours = Math.max(1, Number(w.statutory_hours ?? 200));
  const remainingHours = Math.max(0, Number(w.remaining_hours ?? Math.max(0, statutoryHours - hoursDone)));
  const completionPercent = Math.max(0, Math.min(100, Number(w.completion_percent ?? Math.round((hoursDone / statutoryHours) * 100))));

  const hoursCm = Math.max(0, Number(w.hours_cm ?? 0));
  const hoursTd = Math.max(0, Number(w.hours_td ?? 0));
  const hoursTp = Math.max(0, Number(w.hours_tp ?? 0));
  const totalTypedHours = Math.max(1, hoursCm + hoursTd + hoursTp);

  const cmBarPct = Math.min(100, (hoursCm / statutoryHours) * 100);
  const tdBarPct = Math.min(100 - cmBarPct, (hoursTd / statutoryHours) * 100);
  const tpBarPct = Math.min(100 - cmBarPct - tdBarPct, (hoursTp / statutoryHours) * 100);

  // Vacataire fiscal calculation (CGI Art. 73-II-F : 17% IGR)
  const hourlyRate = Number(w.hourly_rate ?? 0);
  const grossAmount = Number(w.estimated_payment ?? hoursDone * hourlyRate);
  const igrAmount = Math.round(grossAmount * 0.17);
  const netAmount = Math.max(0, grossAmount - igrAmount);

  const tabs: { id: WorkloadTab; label: string; shortLabel: string; icon: typeof Calendar; count?: number }[] = [
    { id: 'annual', label: 'Vue Annuelle', shortLabel: 'Annuelle', icon: Calendar },
    { id: 'monthly', label: 'Par Mois', shortLabel: 'Par Mois', icon: CalendarDays, count: w.monthly_breakdown?.length },
    { id: 'weekly', label: 'Par Semaine', shortLabel: 'Semaine', icon: Clock, count: w.weekly_schedule_summary?.length },
    { id: 'modules', label: 'Par Module', shortLabel: 'Modules', icon: BookOpen, count: w.modules_breakdown?.length },
  ];

  return (
    <div className="space-y-5 sm:space-y-6 font-sans animate-in fade-in duration-300 text-foreground pb-28">

      {/* ── Admin Role Inspection Bar (only for Admin / Dept Head) ── */}
      {isAdminOrHead && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-muted/70 dark:bg-slate-800/60 px-3.5 py-2.5 rounded-2xl border border-border">
          <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
            <GraduationCap className="w-4 h-4 text-primary shrink-0" />
            <span>Mode Test Admin :</span>
          </div>
          <div className="flex items-center gap-1 bg-card p-1 rounded-xl border border-border">
            {(['auto', 'permanent', 'vacataire'] as const).map((role) => (
              <button
                key={role}
                onClick={() => setAdminSimulatedRole(role)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize',
                  adminSimulatedRole === role
                    ? role === 'vacataire'
                      ? 'bg-amber-500 text-[#0B1F3F]'
                      : 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {role === 'auto' ? 'Auto' : role === 'permanent' ? 'Permanent' : 'Vacataire'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Executive Header Banner (Bleu de Fès & Zellige) ── */}
      <div className="erp-page-banner !border-t-0 rounded-2xl relative overflow-hidden">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#0B1F3F] border border-[#DFA642]/50 text-[#DFA642] flex items-center justify-center shrink-0">
              {isVacataire ? <CreditCard className="w-6 h-6 sm:w-7 sm:h-7" /> : <Clock className="w-6 h-6 sm:w-7 sm:h-7" />}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-[0.08em] bg-white/10 text-[#DFA642] border border-white/15">
                  <KhatamStar size={10} className="text-[#DFA642] shrink-0" />
                  <span>{isVacataire ? 'Vacataire • CGI Art. 73-II-F' : 'Permanent • Statutaire MESRSFC'}</span>
                </span>
                <button
                  onClick={() => refetch()}
                  disabled={isFetching}
                  title="Actualiser les données"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/10 hover:bg-white/20 text-white/80 transition-colors cursor-pointer"
                >
                  <RefreshCw className={cn('w-3 h-3', isFetching && 'animate-spin')} />
                  <span className="hidden sm:inline">Actualiser</span>
                </button>
              </div>
              <h1 className="erp-page-title text-white leading-tight">
                {isVacataire
                  ? 'Vacations & Rémunération'
                  : 'Suivi des Enseignements & Charge Statutaire'}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 font-medium max-w-2xl leading-relaxed">
                {isVacataire
                  ? 'Volumes horaires de vacation certifiés, retenue fiscale IGR (17 %) et suivi de liquidation.'
                  : 'Heures certifiées (CM, TD, TP), séances émargées au cahier de textes et avancement statutaire.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0 w-full lg:w-auto">
            <button
              onClick={handleDownloadWorkloadPdf}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer bg-white/12 hover:bg-white/20 text-white border border-white/20"
            >
              <Download className="w-4 h-4 text-[#DFA642] shrink-0" />
              <span>{isVacataire ? 'Bordereau de Vacation (PDF)' : 'Attestation Service Fait (PDF)'}</span>
            </button>

            {!isVacataire && (
              <button
                onClick={handleDownloadAnnualActivityPdf}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] shadow-xs"
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>Bilan Annuel d'Activité (PDF CNU)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Vacataire Legal Completeness & Payment Pipeline ── */}
      {isVacataire && (() => {
        const docs = [
          { key: 'rib', label: 'RIB Bancaire Certifié', ok: Boolean(w?.dossier?.rib || w?.rib || (user as any)?.rib) },
          { key: 'auth', label: 'Autorisation d’enseigner', ok: Boolean(w?.dossier?.employer_authorization || w?.has_contract) },
          { key: 'diploma', label: 'Copie Diplôme le plus élevé', ok: Boolean(w?.dossier?.diploma || w?.has_contract) },
          { key: 'cin', label: 'Carte Nationale (CIN) valide', ok: Boolean(w?.dossier?.cin || (user as any)?.cin || w?.cin) },
        ];
        const completedCount = docs.filter((d) => d.ok).length;
        const pct = Math.round((completedCount / docs.length) * 100);
        return (
          <div className="bg-card erp-surface rounded-2xl p-4 sm:p-6 border border-border space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/80">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-foreground">
                  Dossier Administratif & Circuit de Liquidation
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  4 pièces réglementaires requises · Retenue libératoire IGR de 17 % (CGI Art. 73-II-F).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25 tabular-nums">
                  {completedCount}/4 pièces ({pct}%)
                </span>
                <Link
                  to="/professor/documents"
                  className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-secondary text-xs font-bold transition-colors"
                >
                  Mes documents fiscaux →
                </Link>
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-[#2A7B76] rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {docs.map((doc) => (
                <div
                  key={doc.key}
                  className={cn(
                    'flex items-center justify-between gap-2 p-3 rounded-xl border',
                    doc.ok
                      ? 'bg-[#2A7B76]/6 border-[#2A7B76]/25 text-foreground'
                      : 'bg-[#C88A1B]/6 border-[#C88A1B]/25 text-foreground'
                  )}
                >
                  <span className="text-xs font-semibold">{doc.label}</span>
                  {doc.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-[#2A7B76] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#C88A1B] shrink-0" />
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">1. Visa Chef de Dép.</span>
                <span className="text-[10px] font-bold uppercase text-[#2A7B76]">Certifié</span>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">2. Signature Direction</span>
                <span className="text-[10px] font-bold uppercase text-primary">Ordonnancement</span>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">3. Trésorerie</span>
                <span className="text-[10px] font-bold uppercase text-[#9A670E] dark:text-[#DFA642]">Net -17% IGR</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── PROGRESS CARD: PERMANENT vs VACATAIRE ── */}
      {!isVacataire ? (
        <div className="bg-card rounded-2xl p-4 sm:p-6 shadow-sm border border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border pb-3.5">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-foreground uppercase tracking-wide flex items-center gap-2">
                <Award className="w-4 h-4 sm:w-5 sm:h-5 text-primary shrink-0" />
                <span>Progression de la Charge Annuelle Statutaire</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-muted-foreground font-medium mt-0.5">
                Année Académique 2026/2027 • ENCG Fès • Quota légal (PES / PH / PA)
              </p>
            </div>
            <span className="self-start sm:self-auto px-3 py-1 bg-primary/8 dark:bg-blue-950 text-primary dark:text-blue-300 border border-primary/20 rounded-xl text-[11px] font-bold shrink-0">
              {completionPercent}% complété
            </span>
          </div>

          {/* Clean Responsive Progress Metrics (ZERO overlap on mobile) */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-3xl font-black text-primary dark:text-blue-400 tabular-nums">
                  {hoursDone}h
                </span>
                <span className="text-xs sm:text-sm font-semibold text-muted-foreground">
                  réalisées sur <strong className="text-foreground">{statutoryHours}h</strong> statutaires
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-muted/60 px-2.5 py-1 rounded-lg self-start sm:self-auto tabular-nums">
                <Clock className="w-3.5 h-3.5 text-primary" />
                {remainingHours}h restantes
              </span>
            </div>

            {/* Segmented CM / TD / TP Progress Bar */}
            <div className="w-full bg-muted rounded-full h-3.5 p-0.5 border border-border overflow-hidden flex gap-0.5">
              {cmBarPct > 0 && (
                <div
                  className="bg-[#1a3673] dark:bg-blue-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${cmBarPct}%` }}
                  title={`CM : ${hoursCm}h`}
                />
              )}
              {tdBarPct > 0 && (
                <div
                  className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${tdBarPct}%` }}
                  title={`TD : ${hoursTd}h`}
                />
              )}
              {tpBarPct > 0 && (
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${tpBarPct}%` }}
                  title={`TP : ${hoursTp}h`}
                />
              )}
            </div>

            {/* 2x2 Mobile / 4-col Desktop Legend Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#1a3673] dark:bg-blue-500 shrink-0" />
                  CM
                </span>
                <strong className="text-foreground tabular-nums">{hoursCm}h</strong>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground font-semibold">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                  TD
                </span>
                <strong className="text-foreground tabular-nums">{hoursTd}h</strong>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  TP
                </span>
                <strong className="text-foreground tabular-nums">{hoursTp}h</strong>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-xs">
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Total</span>
                <strong className="text-emerald-700 dark:text-emerald-300 tabular-nums">{w.total_sessions ?? Math.round(hoursDone / 2)} séan.</strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-card rounded-2xl p-4 sm:p-6 shadow-sm border border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border pb-3.5">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-foreground uppercase tracking-wide flex items-center gap-2">
                <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 shrink-0" />
                <span>Décompte des Heures de Vacation</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-muted-foreground font-medium mt-0.5">
                Contrat : <strong className="font-mono text-foreground">{w.contract_ref}</strong> • ENCG Fès
              </p>
            </div>
            <span className="self-start sm:self-auto px-3 py-1 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-xl text-[11px] font-bold shrink-0">
              {hourlyRate} MAD / heure
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                  {hoursDone}h
                </span>
                <span className="text-xs sm:text-sm font-semibold text-muted-foreground">
                  effectuées & facturables ({w.total_sessions ?? Math.round(hoursDone / 2)} séances)
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg self-start sm:self-auto tabular-nums">
                Net estimé : {netAmount.toLocaleString()} MAD
              </span>
            </div>

            <div className="w-full bg-muted rounded-full h-3 p-0.5 border border-border overflow-hidden">
              <div
                className="bg-gradient-to-r from-amber-500 to-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: hoursDone > 0 ? '100%' : '0%' }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <span className="text-muted-foreground font-semibold">CM</span>
                <strong className="text-foreground tabular-nums">{hoursCm}h</strong>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <span className="text-muted-foreground font-semibold">TD</span>
                <strong className="text-foreground tabular-nums">{hoursTd}h</strong>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-muted/40 border border-border/60 text-xs">
                <span className="text-muted-foreground font-semibold">IGR (17%)</span>
                <strong className="text-rose-600 dark:text-rose-400 tabular-nums">-{igrAmount.toLocaleString()} MAD</strong>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-xs">
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Brut</span>
                <strong className="text-emerald-700 dark:text-emerald-300 tabular-nums">{grossAmount.toLocaleString()} MAD</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── INTERACTIVE 2x2 MOBILE / 4-COL DESKTOP KPI CARDS ── */}
      {!isVacataire ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => jumpToTab('weekly')}
            className="text-left bg-card hover:border-primary/40 rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border transition-all cursor-pointer group flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-primary/8 dark:bg-blue-950 text-primary dark:text-blue-400 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Hebdomadaire</div>
              <div className="text-lg sm:text-2xl font-black text-foreground tabular-nums mt-0.5">
                {w.weekly_hours ?? 0}h <span className="text-xs font-semibold text-muted-foreground">/ sem.</span>
              </div>
              <div className="text-[11px] font-semibold text-primary dark:text-blue-400 mt-0.5 truncate">
                {w.weekly_schedule_summary?.length ?? 0} séances / semaine
              </div>
            </div>
          </button>

          <Link
            to="/professor/quick-attendance"
            className="text-left bg-card hover:border-emerald-400/50 rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border transition-all group flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Cahier de Textes</div>
              <div className="text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {w.cahier_de_texte_count ?? 0} <span className="text-xs font-semibold">séan.</span>
              </div>
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 truncate">
                {w.cahier_de_texte_compliance ?? 'Émarger →'}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => jumpToTab('modules')}
            className="text-left bg-card hover:border-indigo-400/50 rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border transition-all cursor-pointer group flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Syllabus</div>
              <div className="text-lg sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                {w.syllabus_progress ?? 0}%
              </div>
              <div className="text-[11px] font-semibold text-muted-foreground mt-0.5 truncate">
                {w.modules_breakdown?.length ?? 0} module(s) actif(s)
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleDownloadWorkloadPdf}
            className="text-left bg-card hover:border-teal-400/50 rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border transition-all cursor-pointer group flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <Download className="w-3.5 h-3.5 text-muted-foreground group-hover:text-teal-600 transition-colors" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Service Fait</div>
              <div className="text-xs sm:text-sm font-bold text-foreground leading-snug mt-0.5 line-clamp-2">
                {hoursDone > 0 ? 'Conforme statutaire' : 'En attente'}
              </div>
              <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 mt-0.5 truncate">
                Télécharger PDF →
              </div>
            </div>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-card rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border flex flex-col justify-between gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Heures Liquidables</div>
              <div className="text-lg sm:text-2xl font-black text-foreground tabular-nums mt-0.5">{hoursDone}h</div>
              <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">{w.weekly_hours ?? 0}h / sem.</div>
            </div>
          </div>

          <div className="bg-card rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border flex flex-col justify-between gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/8 dark:bg-blue-950 text-primary dark:text-blue-400 flex items-center justify-center">
              <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Montant Brut</div>
              <div className="text-lg sm:text-2xl font-black text-foreground tabular-nums mt-0.5">{grossAmount.toLocaleString()} <span className="text-xs font-bold">MAD</span></div>
              <div className="text-[11px] font-semibold text-muted-foreground mt-0.5">Taux : {hourlyRate} MAD/h</div>
            </div>
          </div>

          <div className="bg-card rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border flex flex-col justify-between gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Net (après IGR 17%)</div>
              <div className="text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">{netAmount.toLocaleString()} <span className="text-xs font-bold">MAD</span></div>
              <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5">IGR : -{igrAmount.toLocaleString()} MAD</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadWorkloadPdf}
            className="text-left bg-card hover:border-primary/40 rounded-2xl p-3.5 sm:p-5 shadow-xs border border-border transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <Download className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider">Virement</div>
              <div className="text-xs font-bold text-foreground leading-snug mt-0.5 line-clamp-2">{w.virement_status}</div>
              <div className="text-[11px] font-semibold text-primary mt-0.5">Bordereau PDF →</div>
            </div>
          </button>
        </div>
      )}

      {/* ── UNIFIED DETAIL TABS (Permanent & Vacataire both get all 4 views!) ── */}
      <div ref={detailsSectionRef} className="bg-card rounded-2xl p-4 sm:p-6 shadow-sm border border-border space-y-5 scroll-mt-20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 border-b border-border pb-4">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-foreground uppercase tracking-wide">
              {isVacataire ? 'Détail des Vacations, Séances & Modules' : 'Détail Pédagogique des Séances & Horaires'}
            </h2>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">
              Consultez votre répartition par année, par mois, par semaine ou par module enseigné
            </p>
          </div>

          {/* 2x2 Grid on Mobile (ZERO clipping!) -> Inline Pill Bar on Desktop */}
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 bg-muted/80 dark:bg-slate-800/80 p-1.5 rounded-2xl w-full lg:w-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap',
                    isActive
                      ? 'bg-card text-[#1a3673] dark:text-white shadow-xs ring-1 ring-border/60'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={cn(
                        'px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums',
                        isActive
                          ? 'bg-primary/10 text-primary dark:bg-blue-950 dark:text-blue-300'
                          : 'bg-background/70 text-muted-foreground'
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── TAB 1: VUE ANNUELLE ── */}
        {activeTab === 'annual' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {[
                {
                  title: 'Volume CM Réalisé',
                  hours: hoursCm,
                  desc: 'Cours Magistraux en amphithéâtre et grandes promotions.',
                  bg: 'bg-blue-50/60 dark:bg-blue-950/30 border-primary/20 dark:border-blue-900/40',
                  accent: 'text-primary dark:text-blue-400',
                  bar: 'bg-[#1a3673] dark:bg-blue-500',
                },
                {
                  title: 'Volume TD Réalisé',
                  hours: hoursTd,
                  desc: "Travaux Dirigés dispensés par groupes d'études réduits.",
                  bg: 'bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-200/70 dark:border-indigo-900/40',
                  accent: 'text-indigo-700 dark:text-indigo-400',
                  bar: 'bg-indigo-500',
                },
                {
                  title: 'Volume TP & Ateliers',
                  hours: hoursTp,
                  desc: 'Travaux Pratiques en laboratoires informatiques & études de cas.',
                  bg: 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-900/40',
                  accent: 'text-emerald-700 dark:text-emerald-400',
                  bar: 'bg-emerald-500',
                },
              ].map((item) => {
                const share = Math.round((item.hours / totalTypedHours) * 100);
                const sessions = Math.round(item.hours / 2);
                return (
                  <div key={item.title} className={cn('p-4 sm:p-5 rounded-2xl border space-y-2.5', item.bg)}>
                    <div className="flex items-center justify-between gap-2">
                      <div className={cn('text-[10px] font-bold uppercase tracking-wider', item.accent)}>
                        {item.title}
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-card/80 text-muted-foreground border border-border/60 tabular-nums">
                        {item.hours > 0 ? `${share}%` : '0%'}
                      </span>
                    </div>
                    <div className="text-2xl font-black text-foreground tabular-nums">
                      {item.hours}h{' '}
                      <span className="text-xs font-semibold text-muted-foreground">
                        / {sessions} séance{sessions > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-card/80 overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all duration-500', item.bar)} style={{ width: `${item.hours > 0 ? share : 0}%` }} />
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* Clean Responsive PDF Callout Box (stacked on mobile, inline on desktop) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-muted/50 dark:bg-slate-800/40 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground">
                    {isVacataire
                      ? 'Bordereau Officiel de Vacation & Décompte IGR prêt au téléchargement'
                      : 'Attestation Officielle de Service Fait disponible au téléchargement'}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Document certifié avec cachet numérique du Chef de Département, du Directeur et QR Code de vérification.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadWorkloadPdf}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Télécharger PDF</span>
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 2: VUE MENSUELLE ── */}
        {activeTab === 'monthly' && (
          <div className="animate-in fade-in duration-200">
            {!w.monthly_breakdown || w.monthly_breakdown.length === 0 ? (
              <div className="py-10 text-center text-xs font-bold text-muted-foreground">
                Aucun décompte mensuel disponible.
              </div>
            ) : (
              <>
                {/* Mobile Monthly Cards (< lg) */}
                <div className="lg:hidden space-y-3">
                  {w.monthly_breakdown.map((row: any, idx: number) => {
                    const rowTotal = Number(row.total ?? 0);
                    const rowGross = Number(row.amount ?? rowTotal * hourlyRate);
                    return (
                      <div key={idx} className="rounded-2xl border border-border bg-muted/20 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-foreground">{row.month} 2026</span>
                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase',
                              row.status?.includes('Certifié') || row.status?.includes('Payé')
                                ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            )}
                          >
                            {row.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 bg-card p-2.5 rounded-xl border border-border/60 text-center">
                          <div>
                            <div className="text-[9px] font-bold uppercase text-muted-foreground">CM</div>
                            <div className="font-mono font-bold text-xs text-foreground mt-0.5">{row.cm ?? 0}h</div>
                          </div>
                          <div>
                            <div className="text-[9px] font-bold uppercase text-muted-foreground">TD</div>
                            <div className="font-mono font-bold text-xs text-foreground mt-0.5">{row.td ?? 0}h</div>
                          </div>
                          <div>
                            <div className="text-[9px] font-bold uppercase text-muted-foreground">TP</div>
                            <div className="font-mono font-bold text-xs text-foreground mt-0.5">{row.tp ?? 0}h</div>
                          </div>
                          <div>
                            <div className="text-[9px] font-bold uppercase text-primary">Total</div>
                            <div className="font-mono font-bold text-xs text-primary mt-0.5">{rowTotal}h</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                          <span>{row.sessions || Math.round(rowTotal / 2)} séances réalisées</span>
                          {isVacataire && (
                            <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {rowGross.toLocaleString()} MAD brut
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Monthly Table (lg+) */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="pb-3 pl-2">Mois</th>
                        <th className="pb-3 text-center">Séances</th>
                        <th className="pb-3 text-center">CM</th>
                        <th className="pb-3 text-center">TD</th>
                        <th className="pb-3 text-center">TP</th>
                        <th className="pb-3 text-center">Total Heures</th>
                        {isVacataire && <th className="pb-3 text-center">Montant Brut</th>}
                        <th className="pb-3 text-right pr-2">{isVacataire ? 'État Règlement' : 'Certification'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 text-xs font-bold">
                      {w.monthly_breakdown.map((row: any, idx: number) => {
                        const rowTotal = Number(row.total ?? 0);
                        const rowGross = Number(row.amount ?? rowTotal * hourlyRate);
                        return (
                          <tr key={idx} className="hover:bg-muted/40 transition-colors">
                            <td className="py-3.5 pl-2 font-bold text-foreground">{row.month} 2026</td>
                            <td className="py-3.5 text-center text-muted-foreground">{row.sessions || Math.round(rowTotal / 2)} séances</td>
                            <td className="py-3.5 text-center text-foreground">{row.cm ?? 0}h</td>
                            <td className="py-3.5 text-center text-foreground">{row.td ?? 0}h</td>
                            <td className="py-3.5 text-center text-foreground">{row.tp ?? 0}h</td>
                            <td className="py-3.5 text-center">
                              <span className="px-3 py-1 bg-primary/8 dark:bg-blue-950 text-primary dark:text-blue-300 rounded-xl font-bold font-mono">
                                {rowTotal}h
                              </span>
                            </td>
                            {isVacataire && (
                              <td className="py-3.5 text-center text-emerald-600 dark:text-emerald-400 font-mono">
                                {rowGross.toLocaleString()} MAD
                              </td>
                            )}
                            <td className="py-3.5 text-right pr-2">
                              <span
                                className={cn(
                                  'px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider',
                                  row.status?.includes('Certifié') || row.status?.includes('Payé')
                                    ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                    : 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                )}
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── TAB 3: VUE HEBDOMADAIRE ── */}
        {activeTab === 'weekly' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 px-3.5 py-2.5 rounded-xl border border-border/60 text-xs">
              <span className="font-semibold text-muted-foreground">
                Total hebdomadaire dédupliqué : <strong className="text-foreground">{w.weekly_hours ?? 0}h / semaine</strong>
              </span>
              <div className="flex items-center gap-3">
                <Link to="/professor/schedule" className="font-bold text-primary hover:underline flex items-center gap-1">
                  Emploi du temps <ArrowRight className="w-3 h-3" />
                </Link>
                <Link to="/professor/quick-attendance" className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1">
                  Faire l'appel <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {!w.weekly_schedule_summary || w.weekly_schedule_summary.length === 0 ? (
              <div className="py-10 text-center text-xs font-bold text-muted-foreground">
                Aucun créneau planifié dans l'emploi du temps.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {w.weekly_schedule_summary.map((slot: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-muted/30 dark:bg-slate-800/50 border border-border flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-primary/10 text-primary dark:bg-blue-950 dark:text-blue-300 text-[10px] font-bold uppercase">
                        {slot.day}
                      </span>
                      <span className="font-mono text-xs font-bold text-muted-foreground">{slot.time}</span>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground leading-snug">{slot.module}</div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground font-medium mt-1.5">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-primary/70 shrink-0" />
                          {slot.group}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-500/80 shrink-0" />
                          {slot.room}
                        </span>
                      </div>
                    </div>
                    <div className="pt-2.5 border-t border-border/70 flex items-center justify-between text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-card border border-border font-bold text-foreground">
                        {slot.type}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                        {slot.duration_hours ?? 2}h certifiées
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: VUE PAR MODULE & SYLLABUS ── */}
        {activeTab === 'modules' && (
          <div className="space-y-3.5 animate-in fade-in duration-200">
            {!w.modules_breakdown || w.modules_breakdown.length === 0 ? (
              <div className="py-10 text-center text-xs font-bold text-muted-foreground">
                Aucun module affecté dans l'emploi du temps.
              </div>
            ) : (
              w.modules_breakdown.map((mod: any, idx: number) => (
                <div key={idx} className="p-4 sm:p-5 rounded-2xl bg-muted/20 dark:bg-slate-800/40 border border-border space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary dark:bg-blue-950 dark:text-blue-300 text-[10px] font-mono font-bold">
                          {mod.code}
                        </span>
                        <h3 className="text-sm font-bold text-foreground">{mod.name}</h3>
                      </div>
                      <p className="text-xs text-muted-foreground font-medium mt-1">
                        {mod.filiere} • {mod.type}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60 shrink-0">
                      <div className="text-base sm:text-lg font-black text-primary dark:text-blue-400 tabular-nums">
                        {mod.total}h{' '}
                        <span className="text-xs font-semibold text-muted-foreground">({mod.sessions} séan.)</span>
                      </div>
                      <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
                        CM {mod.cm}h · TD/TP {(mod.td || 0) + (mod.tp || 0)}h
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar for Module Syllabus */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-muted-foreground">Avancement Cahier de Textes</span>
                      <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">{mod.progress ?? 0}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, mod.progress ?? 0))}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
