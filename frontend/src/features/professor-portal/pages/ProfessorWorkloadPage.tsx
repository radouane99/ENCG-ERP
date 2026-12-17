import { useState } from 'react';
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
AlertCircle
} from 'lucide-react';
import { cn } from '@shared/lib/utils';
import { useQuery } from '@tanstack/react-query';
import api from '@/shared/lib/api';
import { useAuthStore } from '@stores/authStore';
import { openAuthenticatedUrl } from '@shared/lib/documentAccess';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import { toast } from 'sonner';

export default function ProfessorWorkloadPage() {
  const { user, hasRole } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'annual' | 'monthly' | 'weekly' | 'modules'>('annual');
  const [adminSimulatedRole, setAdminSimulatedRole] = useState<'auto' | 'permanent' | 'vacataire'>('auto');

  const { data: workloadData, isLoading, isError } = useQuery({
    queryKey: ['professor-workload'],
    queryFn: async () => {
      const res = await api.get('/professor-portal/workload');
      return res.data?.data ?? null;
    }
  });

  // Automatic Role Detection:
  // 1. Spatie role 'vacataire'
  // 2. Or user.roles array contains 'vacataire'
  // 3. Or backend workload summary marks contract as vacataire
  const isVacataireDetected = hasRole('vacataire') || 
                             (user?.roles && Array.isArray(user.roles) && user.roles.includes('vacataire')) || 
                             Boolean(workloadData?.is_vacataire);

  // Administrative simulation only for admins / dept heads
  const isAdminOrHead = hasRole('super-admin') || hasRole('admin') || hasRole('department-head');
  
  const isVacataire = (isAdminOrHead && adminSimulatedRole !== 'auto')
    ? (adminSimulatedRole === 'vacataire')
    : isVacataireDetected;

  const handleDownloadWorkloadPdf = () => {
    openAuthenticatedUrl('/api/professor-portal/workload-pdf');
    toast.success(
      isVacataire
        ? 'Téléchargement du Bordereau de Vacation Officiel & Décompte pour Paiement.'
        : 'Téléchargement du Bordereau Annuel des Services Pédagogiques & Attestation de Service Fait.'
    );
  };

  const handleDownloadAnnualActivityPdf = () => {
    openAuthenticatedUrl('/api/professor-portal/annual-activity-report/pdf');
    toast.success('Téléchargement du Bilan Annuel d’Activité Universitaire (Dossier de Promotion CNU / MESRSFC).');
  };

  // Loading Skeleton Screen
  if (isLoading) {
    return (
      <div className="space-y-8 font-sans p-2 animate-pulse text-foreground">
        <div className="h-10 bg-slate-200 dark:bg-card rounded-2xl w-80"></div>
        <div className="h-44 bg-slate-200 dark:bg-card rounded-2xl w-full"></div>
        <div className="h-40 bg-slate-200 dark:bg-card rounded-2xl w-full"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-200 dark:bg-card rounded-2xl"></div>
          ))}
        </div>
      </div>
    );
  }

  // Error / Empty State if no professor profile found
  if (isError || !workloadData) {
    return (
      <div className="rounded-2xl bg-card border border-border p-12 text-center space-y-4 max-w-xl mx-auto my-12">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-foreground dark:text-white">Aucune donnée de charge d'enseignement</h2>
        <p className="text-sm text-muted-foreground">
          Aucun profil enseignant ou créneau d'enseignement n'a été trouvé pour votre compte dans la base de données.
        </p>
      </div>
    );
  }

  // 100% Live Database Data - No mock fallbacks
  const w = workloadData;

  return (
    <div className="space-y-8 font-sans animate-in fade-in duration-500 text-foreground pb-28">
      
      {/* ── Role Status Badge & Optional Admin Switcher ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted dark:bg-slate-800/60 p-2.5 rounded-2xl border border-border dark:border-slate-700/60">
        <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground dark:text-foreground pl-2">
          <GraduationCap className="w-4 h-4 text-[#1a3673] dark:text-blue-400" />
          <span>Statut Enseignant Détecté :</span>
          <span className={cn(
            "px-2.5 py-0.5 rounded-lg text-[11px] font-bold uppercase tracking-wider",
            isVacataire 
              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/60" 
              : "bg-primary/10 text-primary dark:bg-blue-950 dark:text-blue-300 border border-blue-300/60"
          )}>
            {isVacataire ? "Enseignant Vacataire (Paiement à l'Heure)" : "Professeur Permanent (Statutaire MESRSFC)"}
          </span>
        </div>

        {/* Administration Inspection Switcher (Only visible to admin / dept-head) */}
        {isAdminOrHead && (
          <div className="flex items-center gap-1.5 text-xs font-bold bg-card p-1 rounded-xl shadow-xs border border-border">
            <span className="text-[10px] text-slate-400 uppercase tracking-widest px-2 font-bold">Mode Test Admin :</span>
            <button
              onClick={() => setAdminSimulatedRole('auto')}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                adminSimulatedRole === 'auto' ? "bg-slate-200 dark:bg-card text-foreground dark:text-white" : "text-muted-foreground"
              )}
            >
              Auto
            </button>
            <button
              onClick={() => setAdminSimulatedRole('permanent')}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                adminSimulatedRole === 'permanent' ? "bg-[#1a3673] text-white" : "text-muted-foreground"
              )}
            >
              Permanent
            </button>
            <button
              onClick={() => setAdminSimulatedRole('vacataire')}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                adminSimulatedRole === 'vacataire' ? "bg-amber-500 text-[#1a3673]" : "text-muted-foreground"
              )}
            >
              Vacataire
            </button>
          </div>
        )}
      </div>

      {/* ── Executive Header Banner (Bleu de Fès & Zellige) ── */}
      <div className="erp-page-banner !border-t-0 rounded-2xl relative overflow-hidden">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-xl bg-[#0B1F3F] border border-[#DFA642]/50 text-[#DFA642] flex items-center justify-center shrink-0">
              {isVacataire ? <CreditCard className="w-7 h-7" /> : <Clock className="w-7 h-7" />}
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.09em] bg-white/10 text-[#DFA642] border border-white/15">
                <KhatamStar size={11} className="text-[#DFA642]" />
                {isVacataire ? 'Gestion RH & Décompte Vacations (CGI Art. 73-II-F)' : 'Service Pédagogique & Charge Statutaire'}
              </span>
              <h1 className="erp-page-title text-white">
                {isVacataire
                  ? 'Décompte des Heures de Vacation & Rémunération'
                  : 'Suivi des Enseignements & Charge Statutaire'}
              </h1>
              <p className="text-xs md:text-sm text-white/80 font-medium max-w-2xl">
                {isVacataire
                  ? 'Suivi transparent de vos volumes horaires de vacation réalisés, retenue fiscale IGR (17 %) et ordonnancement de paiement.'
                  : 'Suivi certifié des heures d’enseignement (CM, TD, TP), séances validées au cahier de textes et avancement statutaire.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleDownloadWorkloadPdf}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer bg-white/12 hover:bg-white/20 text-white border border-white/20"
            >
              <Download className="w-4 h-4 text-[#DFA642]" />
              {isVacataire ? 'Bordereau de Vacation (PDF)' : 'Attestation Service Fait (PDF)'}
            </button>

            {!isVacataire && (
              <button
                onClick={handleDownloadAnnualActivityPdf}
                className="px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F]"
              >
                <GraduationCap className="w-4 h-4" />
                Bilan Annuel d'Activité (PDF CNU)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Vacataire Dossier Legal Completeness & Payment Pipeline (CGI Art. 73-II-F) ── */}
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
          <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
                  Conformité Dossier Administratif & Circuit de Liquidation
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Les 4 pièces réglementaires requises avant transmission à la Trésorerie · Retenue libératoire IGR de 17 % (CGI Art. 73-II-F).
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25 tabular-nums">
                  Complétude : {completedCount}/4 ({pct}%)
                </span>
                <Link
                  to="/professor/documents"
                  className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-secondary text-xs font-semibold transition-colors"
                >
                  Mes documents fiscaux →
                </Link>
              </div>
            </div>

            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-[#2A7B76] rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {docs.map((doc) => (
                <div
                  key={doc.key}
                  className={`flex items-center justify-between p-3.5 rounded-xl border ${
                    doc.ok
                      ? 'bg-[#2A7B76]/6 border-[#2A7B76]/25 text-foreground'
                      : 'bg-[#C88A1B]/6 border-[#C88A1B]/25 text-foreground'
                  }`}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
              <div className="p-3 rounded-lg bg-muted/40 border border-border flex items-center justify-between">
                <span className="font-semibold text-foreground">1. Visa Chef de Département</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#2A7B76]">Heures certifiées</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border flex items-center justify-between">
                <span className="font-semibold text-foreground">2. Signature Direction / SG</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.05em] text-primary">Ordonnancement</span>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border flex items-center justify-between">
                <span className="font-semibold text-foreground">3. Liquidation Trésorerie</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#9A670E] dark:text-[#DFA642]">Net après IGR 17%</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── AUTOMATIC VIEW SWITCHING: PERMANENT vs VACATAIRE ── */}
      {!isVacataire ? (
        /* ============================================================ */
        /*               PROFESSEUR PERMANENT VIEW                      */
        /* ============================================================ */
        <>
          {/* Statutory Hours Progression Card */}
          <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-sm border border-border space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-foreground dark:text-white uppercase tracking-wide flex items-center gap-2">
                  <Award className="w-5 h-5 text-primary" />
                  Progression de la Charge Annuelle Statutaire
                </h2>
                <p className="text-xs text-slate-400 font-medium">Année Académique 2026/2027 • ENCG Fès • Quota légal (PES / PH / PA)</p>
              </div>

              <span className="px-3.5 py-1 bg-primary/5 dark:bg-blue-950 text-primary dark:text-blue-300 border border-primary/20 dark:border-primary rounded-xl text-xs font-bold">
                Professeur Permanent
              </span>
            </div>

            {/* Progress Bar */}
            <div className="space-y-3">
              <div className="flex justify-between items-baseline text-sm font-bold">
                <span className="text-foreground dark:text-white">
                  Heures Enseignées Réalisées : <strong className="text-primary dark:text-blue-400 text-lg">{Math.max(0, w.hours_done ?? 0)}h</strong>
                </span>
                <span className="text-muted-foreground font-mono text-xs">
                  Objectif Statutaire Annuel : <strong>{w.statutory_hours ?? 200}h</strong> ({Math.max(0, w.remaining_hours ?? 0)}h restantes)
                </span>
              </div>

              <div className="w-full bg-muted dark:bg-card rounded-full h-4 p-0.5 border border-border overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-blue-600 to-emerald-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.max(0, Math.min(100, w.completion_percent ?? 0))}%` }}
                ></div>
              </div>

              <div className="flex justify-between text-xs font-bold text-muted-foreground pt-1">
                <span>Cours Magistraux (CM) : <strong className="text-foreground dark:text-white">{Math.max(0, w.hours_cm ?? 0)}h</strong></span>
                <span>Travaux Dirigés (TD) : <strong className="text-foreground dark:text-white">{Math.max(0, w.hours_td ?? 0)}h</strong></span>
                <span>Travaux Pratiques (TP) : <strong className="text-foreground dark:text-white">{Math.max(0, w.hours_tp ?? 0)}h</strong></span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{Math.max(0, Math.min(100, w.completion_percent ?? 0))}% complété</span>
              </div>
            </div>
          </div>

          {/* KPI Cards: PURE PEDAGOGICAL (NO MONEY / NO VIREMENT) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
              <div className="w-13 h-13 rounded-2xl bg-primary/5 dark:bg-blue-950 text-primary dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Volume Hebdomadaire</div>
                <div className="text-2xl font-bold text-foreground dark:text-white">{w.weekly_hours ?? 0} Heures / sem.</div>
                <div className="text-[11px] font-bold text-primary dark:text-blue-400">
                  {w.weekly_schedule_summary?.length ?? 0} séances par semaine
                </div>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
              <div className="w-13 h-13 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Cahier de Textes</div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{w.cahier_de_texte_count ?? 0} Séances</div>
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{w.cahier_de_texte_compliance ?? 'Non renseigné'}</div>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
              <div className="w-13 h-13 rounded-2xl bg-primary/5 dark:bg-indigo-950 text-primary dark:text-indigo-400 flex items-center justify-center font-bold shrink-0">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Avancement Syllabus</div>
                <div className="text-2xl font-bold text-primary dark:text-indigo-400">{w.syllabus_progress ?? 0}% Réalisé</div>
                <div className="text-[11px] font-bold text-muted-foreground">Moyenne globale des modules</div>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
              <div className="w-13 h-13 rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Service Fait</div>
                <div className="text-xs font-bold text-foreground dark:text-white leading-snug">{w.service_status}</div>
                <div className="text-[11px] font-bold text-teal-600 dark:text-teal-400">Statut officiel académique</div>
              </div>
            </div>
          </div>

          {/* Temporal Period Tabs Selector (Par Semaine / Par Mois / Par An / Modules) */}
          <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-sm border border-border space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-foreground dark:text-white uppercase tracking-wide">
                  Détail Pédagogique des Séances & Horaires
                </h2>
                <p className="text-xs text-slate-400 font-medium">Consultez vos séances par semaine, par mois ou par module enseigné</p>
              </div>

              {/* Tabs Navigation */}
              <div className="flex items-center gap-1 bg-muted dark:bg-card p-1 rounded-2xl">
                <button
                  onClick={() => setActiveTab('annual')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                    activeTab === 'annual'
                      ? "bg-card text-[#1a3673] dark:text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground dark:hover:text-white"
                  )}
                >
                  <Calendar className="w-3.5 h-3.5" /> Vue Annuelle
                </button>
                <button
                  onClick={() => setActiveTab('monthly')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                    activeTab === 'monthly'
                      ? "bg-card text-[#1a3673] dark:text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground dark:hover:text-white"
                  )}
                >
                  <CalendarDays className="w-3.5 h-3.5" /> Par Mois
                </button>
                <button
                  onClick={() => setActiveTab('weekly')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                    activeTab === 'weekly'
                      ? "bg-card text-[#1a3673] dark:text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground dark:hover:text-white"
                  )}
                >
                  <Clock className="w-3.5 h-3.5" /> Par Semaine
                </button>
                <button
                  onClick={() => setActiveTab('modules')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                    activeTab === 'modules'
                      ? "bg-card text-[#1a3673] dark:text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground dark:hover:text-white"
                  )}
                >
                  <BookOpen className="w-3.5 h-3.5" /> Par Module
                </button>
              </div>
            </div>

            {/* TAB CONTENT 1: VUE ANNUELLE & STATUTAIRE */}
            {activeTab === 'annual' && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-blue-50/50 dark:bg-blue-950/30 border border-primary/20 dark:border-blue-900/40 space-y-2">
                    <div className="text-[10px] font-bold uppercase text-primary dark:text-blue-400 tracking-wider">Volume CM Réalisé</div>
                    <div className="text-2xl font-bold text-foreground dark:text-white">
                      {Math.max(0, w.hours_cm ?? 0)}h <span className="text-xs font-normal text-muted-foreground">/ {Math.max(0, Math.round((w.hours_cm ?? 0) / 2))} séances</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Cours Magistraux en amphithéâtre et grandes promotions.</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-primary/20 dark:border-indigo-900/40 space-y-2">
                    <div className="text-[10px] font-bold uppercase text-primary dark:text-indigo-400 tracking-wider">Volume TD Réalisé</div>
                    <div className="text-2xl font-bold text-foreground dark:text-white">
                      {Math.max(0, w.hours_td ?? 0)}h <span className="text-xs font-normal text-muted-foreground">/ {Math.max(0, Math.round((w.hours_td ?? 0) / 2))} séances</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Travaux Dirigés dispensés par groupes d'études réduits.</p>
                  </div>
                  <div className="p-5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 space-y-2">
                    <div className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">Volume TP & Ateliers</div>
                    <div className="text-2xl font-bold text-foreground dark:text-white">
                      {Math.max(0, w.hours_tp ?? 0)}h <span className="text-xs font-normal text-muted-foreground">/ {Math.max(0, Math.round((w.hours_tp ?? 0) / 2))} séances</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Travaux Pratiques en laboratoires informatiques & études de cas.</p>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-muted/50 dark:bg-slate-800/40 border border-border dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span className="text-xs font-bold text-slate-700 dark:text-foreground">
                      Attestation Officielle de Service Fait disponible au téléchargement avec visa numérique du Chef de Département et du Doyen.
                    </span>
                  </div>
                  <button 
                    onClick={handleDownloadWorkloadPdf}
                    className="text-xs font-bold text-primary dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                  >
                    Télécharger PDF →
                  </button>
                </div>
              </div>
            )}

            {/* TAB CONTENT 2: VUE MENSUELLE */}
            {activeTab === 'monthly' && (
              <div className="animate-in fade-in duration-300">
                {(!w.monthly_breakdown || w.monthly_breakdown.length === 0) ? (
                  <div className="py-12 text-center text-xs font-bold text-slate-400">
                    Aucun décompte mensuel disponible.
                  </div>
                ) : (
                  <>
                    {/* Mobile Monthly Cards (< lg) */}
                    <div className="lg:hidden space-y-3">
                      {w.monthly_breakdown.map((row: any, idx: number) => (
                        <div key={idx} className="rounded-2xl border border-border bg-muted/20 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-foreground">{row.month} 2026</span>
                            <span className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase",
                              row.status?.includes('Certifié')
                                ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                                : "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                            )}>
                              {row.status}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5 bg-card/80 p-2.5 rounded-xl border border-border/60 text-center">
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
                              <div className="font-mono font-bold text-xs text-primary mt-0.5">{row.total ?? 0}h</div>
                            </div>
                          </div>
                          <div className="text-[11px] font-medium text-muted-foreground">
                            {row.sessions || Math.round((row.total ?? 0) / 2)} séances réalisées
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Monthly Table (lg+) */}
                    <div className="hidden lg:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pl-2">Mois</th>
                        <th className="pb-3 text-center">Séances Réalisées</th>
                        <th className="pb-3 text-center">Cours Magistral (CM)</th>
                        <th className="pb-3 text-center">Travaux Dirigés (TD)</th>
                        <th className="pb-3 text-center">Travaux Pratiques (TP)</th>
                        <th className="pb-3 text-center">Total Heures</th>
                        <th className="pb-3 text-right pr-2">Certification Cahier de Texte</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-bold">
                      {w.monthly_breakdown.map((row: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-4 pl-2 font-bold text-foreground dark:text-white">{row.month} 2026</td>
                          <td className="py-4 text-center text-slate-700 dark:text-foreground">{row.sessions || Math.round((row.total ?? 0) / 2)} séances</td>
                          <td className="py-4 text-center text-slate-700 dark:text-foreground">{row.cm ?? 0}h</td>
                          <td className="py-4 text-center text-slate-700 dark:text-foreground">{row.td ?? 0}h</td>
                          <td className="py-4 text-center text-slate-700 dark:text-foreground">{row.tp ?? 0}h</td>
                          <td className="py-4 text-center">
                            <span className="px-3 py-1 bg-primary/5 dark:bg-blue-950 text-primary dark:text-blue-300 rounded-xl font-bold font-mono">
                              {row.total ?? 0}h
                            </span>
                          </td>
                          <td className="py-4 text-right pr-2">
                            <span className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                              row.status?.includes('Certifié') 
                                ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" 
                                : "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                            )}>
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB CONTENT 3: VUE HEBDOMADAIRE (RYTHME DE SEMAINE) */}
            {activeTab === 'weekly' && (
              <div className="space-y-4 animate-in fade-in duration-300">
                {(!w.weekly_schedule_summary || w.weekly_schedule_summary.length === 0) ? (
                  <div className="py-12 text-center text-xs font-bold text-slate-400">
                    Aucun créneau planifié dans l'emploi du temps.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {w.weekly_schedule_summary.map((slot: any, idx: number) => (
                      <div key={idx} className="p-4 rounded-2xl bg-muted/50 dark:bg-slate-800/60 border border-border dark:border-slate-700/60 flex flex-col justify-between space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-lg bg-primary/10 text-primary dark:bg-blue-950 dark:text-blue-300 text-[10px] font-bold uppercase">
                            {slot.day}
                          </span>
                          <span className="font-mono text-xs font-bold text-muted-foreground">{slot.time}</span>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-foreground dark:text-white">{slot.module}</div>
                          <div className="text-xs text-muted-foreground font-medium mt-0.5">
                            {slot.group} • {slot.room}
                          </div>
                        </div>
                        <div className="pt-2 border-t border-border dark:border-slate-700/50 flex items-center justify-between text-[11px]">
                          <span className="font-bold text-muted-foreground">Type : {slot.type}</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">{slot.duration_hours ?? 2}h certifiées</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT 4: VUE PAR MODULE & SYLLABUS */}
            {activeTab === 'modules' && (
              <div className="space-y-4 animate-in fade-in duration-300">
                {(!w.modules_breakdown || w.modules_breakdown.length === 0) ? (
                  <div className="py-12 text-center text-xs font-bold text-slate-400">
                    Aucun module affecté dans l'emploi du temps.
                  </div>
                ) : (
                  w.modules_breakdown.map((mod: any, idx: number) => (
                    <div key={idx} className="p-5 rounded-2xl bg-card border border-border shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-muted dark:bg-card text-[10px] font-mono font-bold text-slate-700 dark:text-foreground">
                              {mod.code}
                            </span>
                            <h3 className="text-sm font-bold text-foreground dark:text-white">{mod.name}</h3>
                          </div>
                          <p className="text-xs text-muted-foreground font-medium mt-1">{mod.filiere} • Type : {mod.type}</p>
                        </div>

                        <div className="text-right">
                          <div className="text-lg font-bold text-primary dark:text-blue-400">
                            {mod.total}h <span className="text-xs text-slate-400">({mod.sessions} séances)</span>
                          </div>
                          <span className="text-xs font-bold text-slate-400">CM : {mod.cm}h | TD/TP : {mod.td + (mod.tp || 0)}h</span>
                        </div>
                      </div>

                      {/* Progress Bar for Module Syllabus */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-muted-foreground">Avancement des chapitres au Cahier de Textes</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">{mod.progress}%</span>
                        </div>
                        <div className="w-full bg-muted dark:bg-card rounded-full h-2.5 overflow-hidden">
                          <div 
                            className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                            style={{ width: `${mod.progress}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

          </div>
        </>
      ) : (
        /* ============================================================ */
        /*               PROFESSEUR VACATAIRE VIEW                      */
        /* ============================================================ */
        <>
          {/* Vacation Hours Progression */}
          <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-sm border border-border space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold text-foreground dark:text-white uppercase tracking-wide flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-amber-500" />
                  Décompte des Heures de Vacation Réalisées
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  Réf. Contrat de Vacation : <strong className="font-mono text-slate-700 dark:text-foreground">{w.contract_ref}</strong> • ENCG Fès
                </p>
              </div>

              <span className="px-3.5 py-1 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-xl text-xs font-bold">
                Enseignant Vacataire
              </span>
            </div>

            {/* Volume Stats */}
            <div className="space-y-3">
              <div className="flex justify-between items-baseline text-sm font-bold">
                <span className="text-foreground dark:text-white">
                  Heures Effectuées & Facturables : <strong className="text-amber-600 dark:text-amber-400 text-lg">{w.hours_done ?? 0}h</strong>
                </span>
                <span className="text-muted-foreground font-mono text-xs">
                  Paiement horaire à la vacation : <strong>{w.hourly_rate ?? 0} MAD / heure</strong>
                </span>
              </div>

              <div className="w-full bg-muted dark:bg-card rounded-full h-4 p-0.5 border border-border overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-amber-500 to-emerald-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `100%` }}
                ></div>
              </div>

              <div className="flex justify-between text-xs font-bold text-muted-foreground pt-1">
                <span>CM : <strong className="text-foreground dark:text-white">{w.hours_cm ?? 0}h</strong></span>
                <span>TD : <strong className="text-foreground dark:text-white">{w.hours_td ?? 0}h</strong></span>
                <span>Total Séances : <strong className="text-foreground dark:text-white">{w.total_sessions ?? 0} séances</strong></span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">Service validé</span>
              </div>
            </div>
          </div>

          {/* FINANCIAL KPI CARDS ("DKSHI DYAL L'KHLASS") */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
                <Clock className="w-7 h-7" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Heures de Vacation</div>
                <div className="text-2xl font-bold text-foreground dark:text-white">{w.hours_done ?? 0} Heures</div>
                <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400">Total liquidable 2026</div>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                <CreditCard className="w-7 h-7" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Montant Brut Prévisionnel</div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {w.estimated_payment ? w.estimated_payment.toLocaleString() : ((w.hours_done ?? 0) * (w.hourly_rate ?? 0)).toLocaleString()} MAD
                </div>
                <div className="text-[11px] font-bold text-muted-foreground">Taux : {w.hourly_rate ?? 0} MAD / h</div>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-primary/5 dark:bg-blue-950 text-primary dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Circuit du Virement</div>
                <div className="text-xs font-bold text-foreground dark:text-white leading-snug">{w.virement_status}</div>
                <div className="text-[11px] font-bold text-primary dark:text-blue-400">Bordereau Trésorerie</div>
              </div>
            </div>
          </div>

          {/* Monthly Payment Breakdown Table */}
          <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-sm border border-border space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="text-base font-bold text-foreground dark:text-white uppercase tracking-wide">
                Bordereau Mensuel des Vacations pour Paiement
              </h2>
              <span className="text-xs font-bold text-slate-400">Contrôlé par le Service Comptabilité</span>
            </div>

            <div className="overflow-x-auto">
              {(!w.monthly_breakdown || w.monthly_breakdown.length === 0) ? (
                <div className="py-12 text-center text-xs font-bold text-slate-400">
                  Aucun décompte mensuel disponible.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="pb-3 pl-2">Mois</th>
                      <th className="pb-3 text-center">CM</th>
                      <th className="pb-3 text-center">TD</th>
                      <th className="pb-3 text-center">Total Heures</th>
                      <th className="pb-3 text-center">Taux Horaire</th>
                      <th className="pb-3 text-center">Montant Brut</th>
                      <th className="pb-3 text-right pr-2">État Règlement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-bold">
                    {w.monthly_breakdown.map((row: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-4 pl-2 font-bold text-foreground dark:text-white">{row.month} 2026</td>
                        <td className="py-4 text-center text-slate-700 dark:text-foreground">{row.cm ?? 0}h</td>
                        <td className="py-4 text-center text-slate-700 dark:text-foreground">{row.td ?? 0}h</td>
                        <td className="py-4 text-center font-mono font-bold text-foreground dark:text-white">{row.total ?? 0}h</td>
                        <td className="py-4 text-center text-muted-foreground">{w.hourly_rate ?? 0} MAD</td>
                        <td className="py-4 text-center text-emerald-600 dark:text-emerald-400 font-bold">
                          {(row.amount || (row.total ?? 0) * (w.hourly_rate ?? 0)).toLocaleString()} MAD
                        </td>
                        <td className="py-4 text-right pr-2">
                          <span className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                            row.status?.includes('Payé') || row.status?.includes('Certifié')
                              ? "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" 
                              : "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                          )}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}

    </div>
  );
}
