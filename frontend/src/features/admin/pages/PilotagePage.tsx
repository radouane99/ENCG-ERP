import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Target,
  Settings,
  AlertTriangle,
  ShieldAlert,
  BarChart3,
  Clock,
  FileText,
  XCircle,
  GraduationCap,
  FileDown,
  ChevronRight,
  X,
  User,
  RefreshCcw,
  Users,
  Briefcase,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api from '@shared/lib/api';
import { cn, cleanUtf8Text } from '@shared/lib/utils';
import {
  KhatamStar,
  ZelligeCornerWatermark,
  ZelligeFrieze,
} from '@shared/components/layout/FassiZelligeMotifs';

const FILIERE_PALETTE = ['#133A72', '#2A7B76', '#C88A1B', '#1E4E8C', '#A31F24', '#0F766E', '#7C5810'];
const GENDER_COLORS = ['#133A72', '#2A7B76', '#C88A1B'];

interface VacataireLoadItem {
  id: number;
  name: string;
  hours: number;
  cap: number;
  ratio: number;
  status: string;
}

export default function PilotagePage() {
  const [warningThreshold, setWarningThreshold] = useState(80);
  const [disciplineThreshold, setDisciplineThreshold] = useState(120);
  const [showConfig, setShowConfig] = useState(false);
  const [activeTab, setActiveTab] = useState<'early_warnings' | 'discipline' | 'justifications' | 'vacataires'>('early_warnings');

  const { data: liveDashboard, refetch: refetchDashboard, isFetching: fetchingDash } = useQuery({
    queryKey: ['academic-pilotage-dashboard', warningThreshold, disciplineThreshold],
    queryFn: async () => {
      const res = await api.get('/admin/pilotage/dashboard', {
        params: { warning_threshold: warningThreshold, discipline_threshold: disciplineThreshold },
      });
      return res.data?.data || res.data || {};
    },
  });

  const { data: cockpit, refetch: refetchCockpit, isFetching: fetchingCockpit } = useQuery({
    queryKey: ['direction-cockpit'],
    queryFn: async () => {
      const res = await api.get('/admin/pilotage/cockpit');
      return res.data?.data || {};
    },
  });

  const { data: globalMetrics, refetch: refetchGlobal, isFetching: fetchingGlobal } = useQuery({
    queryKey: ['pilotage-global-metrics'],
    queryFn: async () => {
      const res = await api.get('/dashboard/pilotage/metrics');
      return res.data?.data || {};
    },
  });

  const isRefreshing = fetchingDash || fetchingCockpit || fetchingGlobal;

  const handleRefreshAll = () => {
    void Promise.all([refetchDashboard(), refetchCockpit(), refetchGlobal()]);
    toast.success('Indicateurs de pilotage synchronisés avec la base de données.');
  };

  const liveStats = liveDashboard?.stats || {};
  const disciplineCases = Array.isArray(liveDashboard?.discipline_cases) ? liveDashboard.discipline_cases : [];
  const justifications = Array.isArray(liveDashboard?.pending_justifications) ? liveDashboard.pending_justifications : [];
  const earlyWarnings = Array.isArray(cockpit?.early_warnings) ? cockpit.early_warnings : [];
  const vacataireLoad: VacataireLoadItem[] = Array.isArray(cockpit?.vacataire_load) ? cockpit.vacataire_load : [];

  const charts = globalMetrics?.charts || {};
  const kpis = globalMetrics?.kpis || {};
  const studentsByFiliere = Array.isArray(charts.students_by_filiere)
    ? charts.students_by_filiere.map((item: any) => ({
        name: String(item.name || 'ENCG'),
        value: Number(item.value || 0),
      }))
    : [];

  const genderData = Array.isArray(charts.students_gender)
    ? charts.students_gender
        .filter((g: any) => Number(g.total || 0) > 0)
        .map((g: any) => ({
          name: g.gender === 'F' ? 'Femmes' : g.gender === 'M' ? 'Hommes' : 'Non renseigné',
          value: Number(g.total || 0),
        }))
    : [];

  const hrPermanents = Number(charts.hr?.permanents ?? 0);
  const hrVacataires = Number(charts.hr?.vacataires ?? 0);
  const budgetConsomme = Number(charts.finances?.budget_consomme ?? 0);
  const budgetEnAttente = Number(charts.finances?.en_attente ?? 0);
  const totalStudentsGlobal = Number(kpis.total_students ?? 0);
  const totalProfessorsGlobal = Number(kpis.total_professors ?? 0);

  const stats = [
    {
      id: 1,
      label: `Étudiants à risque (≥ ${warningThreshold}h)`,
      value: String(liveStats.students_at_risk ?? 0),
      badge: 'RISQUE',
      icon: AlertTriangle,
      borderTop: 'border-t-[#C88A1B]',
      iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]',
      badgeStyle: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border-[#C88A1B]/25',
      link: '/admin/absences',
    },
    {
      id: 2,
      label: `Conseil de discipline (≥ ${disciplineThreshold}h)`,
      value: String(liveStats.discipline_cases_count ?? 0),
      badge: 'DISCIPLINE',
      icon: ShieldAlert,
      borderTop: 'border-t-[#A31F24]',
      iconBg: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376]',
      badgeStyle: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border-[#A31F24]/25',
      link: '/discipline',
    },
    {
      id: 3,
      label: 'Heures non justifiées cumulées',
      value: `${liveStats.unjustified_hours ?? 0}h`,
      badge: 'ASSIDUITÉ',
      icon: BarChart3,
      borderTop: 'border-t-[#133A72]',
      iconBg: 'bg-primary/10 text-primary',
      badgeStyle: 'bg-primary/10 text-primary border-primary/20',
      link: '/admin/absences',
    },
    {
      id: 4,
      label: 'Justificatifs en attente',
      value: String(liveStats.pending_justifications ?? 0),
      badge: 'GUICHET',
      icon: Clock,
      borderTop: 'border-t-[#C88A1B]',
      iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]',
      badgeStyle: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border-[#C88A1B]/25',
      link: '/admin/absences',
    },
    {
      id: 5,
      label: 'Absences aux examens',
      value: String(liveStats.exam_absences ?? 0),
      badge: 'EXAMENS',
      icon: FileText,
      borderTop: 'border-t-[#133A72]',
      iconBg: 'bg-primary/10 text-primary',
      badgeStyle: 'bg-primary/10 text-primary border-primary/20',
      link: '/admin/exams',
    },
    {
      id: 6,
      label: 'Cas de fraude détectés',
      value: String(liveStats.fraud_cases ?? 0),
      badge: 'INTÉGRITÉ',
      icon: XCircle,
      borderTop: 'border-t-[#A31F24]',
      iconBg: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376]',
      badgeStyle: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border-[#A31F24]/25',
      link: '/discipline',
    },
    {
      id: 7,
      label: 'Rattrapages accordés',
      value: String(liveStats.retakes_granted ?? 0),
      badge: 'RATTRAPAGE',
      icon: GraduationCap,
      borderTop: 'border-t-[#2A7B76]',
      iconBg: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1]',
      badgeStyle: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border-[#2A7B76]/25',
      link: '/admin/grades',
    },
    {
      id: 8,
      label: 'Convocations en attente',
      value: String(liveStats.convocations_pending ?? 0),
      badge: 'CONVOCS',
      icon: FileDown,
      borderTop: 'border-t-[#2A7B76]',
      iconBg: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1]',
      badgeStyle: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border-[#2A7B76]/25',
      link: '/admin/convocations',
    },
  ];

  const handleSaveThresholds = () => {
    toast.success('Seuils de pilotage mis à jour.', {
      description: `Seuil Avertissement : ${warningThreshold}h · Seuil Discipline : ${disciplineThreshold}h`,
    });
    void refetchDashboard();
    setShowConfig(false);
  };

  const handleConvoquer = (student: string) => {
    toast.info(`Ouvrez le module Discipline pour émettre la convocation formelle de ${student}.`);
  };

  const handleValidateJustification = async (id: string, student: string) => {
    try {
      await api.patch(`/admin/absences-justifications/${id}/status`, { status: 'approved' });
      toast.success(`Justification approuvée pour ${student}.`);
      void refetchDashboard();
    } catch {
      toast.error(`La justification de ${student} n’a pas pu être approuvée.`);
      void refetchDashboard();
    }
  };

  const handleRejectJustification = async (id: string, student: string) => {
    try {
      await api.patch(`/admin/absences-justifications/${id}/status`, { status: 'rejected' });
      toast.success(`Rejet de la justification enregistré pour ${student}.`);
      void refetchDashboard();
    } catch {
      toast.error(`Le rejet de la justification de ${student} n’a pas pu être enregistré.`);
      void refetchDashboard();
    }
  };

  return (
    <div className="max-w-[1700px] mx-auto space-y-6 font-sans animate-in fade-in pb-24">
      {/* ── Institutional Bleu de Fès & Zellige Banner ── */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0 text-white">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-6 sm:p-8 lg:p-9 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-5">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#0B1F3F] border-2 border-[#DFA642]/60 flex items-center justify-center shrink-0">
                <Target className="w-7 h-7 sm:w-8 sm:h-8 text-[#DFA642]" />
              </div>
              <div>
                <div className="inline-flex items-center gap-2 bg-white/10 text-[#DFA642] px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest mb-2 border border-white/15">
                  <KhatamStar size={11} className="text-[#DFA642]" />
                  <span>ENCG Fès · USMBA · Gouvernance & Pilotage 360°</span>
                </div>
                <h1 className="text-white leading-tight erp-page-title">
                  Cockpit Direction & Vigilance Académique
                </h1>
                <p className="text-blue-100/85 text-xs sm:text-sm font-medium mt-1 max-w-2xl">
                  Supervision analytique en direct des effectifs, de la charge vacataires (IGR 17 %), des alertes précoces et des décisions disciplinaires.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleRefreshAll}
                disabled={isRefreshing}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-xs font-semibold text-white flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
              >
                <RefreshCcw className={cn('w-3.5 h-3.5 text-[#DFA642]', isRefreshing && 'animate-spin')} />
                <span>Actualiser</span>
              </button>

              <button
                type="button"
                onClick={() => setShowConfig(!showConfig)}
                className="px-4 py-2.5 bg-[#DFA642] hover:bg-[#e8b454] rounded-xl text-xs font-bold text-[#0B1F3F] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Seuils ({warningThreshold}h / {disciplineThreshold}h)</span>
              </button>
            </div>
          </div>

          {/* Live Executive Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-white/12">
            {[
              { label: 'EFFECTIF TOTAL ÉTUDIANTS', value: totalStudentsGlobal.toLocaleString('fr-FR'), accent: 'text-[#DFA642]' },
              { label: 'CORPS ENSEIGNANT ACTIF', value: `${totalProfessorsGlobal} (${hrPermanents} P · ${hrVacataires} V)`, accent: 'text-[#9EE3DE]' },
              { label: 'MODULES À RISQUE (< 6/20)', value: String(cockpit?.modules_at_risk ?? 0), accent: 'text-white' },
              { label: 'FILE D’ATTENTE ADMISSIONS', value: String(cockpit?.tafem_queue ?? 0), accent: 'text-[#DFA642]' },
            ].map((s) => (
              <div key={s.label} className="p-3.5 rounded-xl bg-white/8 border border-white/12">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-100/75 block">{s.label}</span>
                <span className={cn('text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 block', s.accent)}>{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Threshold Configuration Drawer */}
      {showConfig && (
        <div className="p-6 rounded-2xl bg-card border border-border erp-surface space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
              <Settings className="w-4 h-4" />
              <span>Paramétrage des Seuils de Tolérance d’Absence</span>
            </div>
            <button type="button" onClick={() => setShowConfig(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                Seuil d’Avertissement (Heures cumulées)
              </label>
              <input
                type="number"
                value={warningThreshold}
                onChange={(e) => setWarningThreshold(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-background border border-input text-xs font-bold text-foreground focus:outline-none rounded-[var(--control-radius)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground block">
                Seuil Conseil de Discipline (Heures cumulées)
              </label>
              <input
                type="number"
                value={disciplineThreshold}
                onChange={(e) => setDisciplineThreshold(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-background border border-input text-xs font-bold text-foreground focus:outline-none rounded-[var(--control-radius)]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowConfig(false)}
              className="px-4 py-2 bg-muted text-foreground text-xs font-semibold rounded-xl cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSaveThresholds}
              className="px-5 py-2 bg-primary hover:bg-secondary text-primary-foreground text-xs font-semibold rounded-xl cursor-pointer"
            >
              Appliquer les Seuils
            </button>
          </div>
        </div>
      )}

      {/* ── Executive Analytics Row (Live Recharts from /api/dashboard/pilotage/metrics) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Chart 1: Students by Filiere */}
        <div className="lg:col-span-2 rounded-2xl bg-card border border-border erp-surface p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-border/80">
            <div>
              <h2 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
                <TrendingUp className="w-4 h-4 text-primary" />
                <span>Répartition des Effectifs par Filière</span>
              </h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Inscriptions actives consolidées en temps réel (Tronc Commun & Spécialités DENCG)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
              {studentsByFiliere.length} filières
            </span>
          </div>

          <div className="h-[250px] w-full">
            {studentsByFiliere.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                Aucune donnée de répartition par filière disponible pour le moment.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studentsByFiliere} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(19, 58, 114, 0.06)' }}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--card)',
                      color: 'var(--foreground)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="value" name="Étudiants" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {studentsByFiliere.map((entry: { name: string }, index: number) => (
                      <Cell key={entry.name} fill={FILIERE_PALETTE[index % FILIERE_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Parity Donut + HR & Vacation Budget Summary */}
        <div className="rounded-2xl bg-card border border-border erp-surface p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="pb-3 border-b border-border/80">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
              <Users className="w-4 h-4 text-[#2A7B76]" />
              <span>Démographie & Budget Vacations</span>
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Parité étudiante et suivi financier des vacations (CGI 17 %)
            </p>
          </div>

          <div className="h-[155px] w-full">
            {genderData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                Données démographiques en attente.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={genderData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={3}
                  >
                    {genderData.map((entry: { name: string }, index: number) => (
                      <Cell key={entry.name} fill={GENDER_COLORS[index % GENDER_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--card)',
                      color: 'var(--foreground)',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3 text-[11px] font-semibold">
            {genderData.map((g: { name: string; value: number }, i: number) => (
              <span key={g.name} className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: GENDER_COLORS[i % GENDER_COLORS.length] }} />
                <span>{g.name} : <strong className="text-foreground tabular-nums">{g.value}</strong></span>
              </span>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-border/80">
            <div className="p-3 rounded-xl bg-muted/40 border border-border">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">Vacations Payées</span>
              <span className="text-sm font-bold text-[#1F615D] dark:text-[#66C7C1] font-mono tabular-nums mt-0.5 block">
                {budgetConsomme.toLocaleString('fr-FR')} MAD
              </span>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">En Ordonnancement</span>
              <span className="text-sm font-bold text-[#9A670E] dark:text-[#DFA642] font-mono tabular-nums mt-0.5 block">
                {budgetEnAttente.toLocaleString('fr-FR')} MAD
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 8 Operational KPI Cards Grid (Unified Institutional Palette) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              to={item.link}
              className={cn(
                'p-5 rounded-xl border border-border border-t-[3px] bg-card erp-surface hover:border-primary/40 transition-colors flex flex-col justify-between space-y-4',
                item.borderTop,
              )}
            >
              <div className="flex items-center justify-between">
                <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', item.iconBg)}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className={cn('px-2 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider border', item.badgeStyle)}>
                  {item.badge}
                </span>
              </div>

              <div>
                <span className="text-2xl sm:text-[28px] font-bold text-foreground font-mono tabular-nums block leading-tight">
                  {item.value}
                </span>
                <p className="text-xs font-semibold text-muted-foreground mt-1 leading-snug">
                  {item.label}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] font-semibold text-primary pt-2 border-t border-border/60">
                <span>Consulter les dossiers</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* ── Mode Switcher Tabs (4 Operational Workspaces) ── */}
      <div className="flex items-center gap-2 bg-card p-2 rounded-xl border border-border overflow-x-auto">
        {[
          { id: 'early_warnings' as const, label: `Alertes Précoces (${earlyWarnings.length})`, icon: AlertTriangle },
          { id: 'discipline' as const, label: `Conseil de Discipline (${disciplineCases.length})`, icon: ShieldAlert },
          { id: 'justifications' as const, label: `Justificatifs en Attente (${justifications.length})`, icon: Clock },
          { id: 'vacataires' as const, label: `Charge Vacataires (${vacataireLoad.length})`, icon: Briefcase },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className={cn('w-3.5 h-3.5', active ? 'text-[#DFA642]' : '')} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── TAB 1: EARLY WARNINGS ── */}
      {activeTab === 'early_warnings' && (
        <div className="bg-card border border-border rounded-2xl erp-surface overflow-hidden p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div>
              <h3 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
                <AlertTriangle className="w-4 h-4 text-[#C88A1B]" />
                <span>Étudiants en Risque d’Échec ou d’Élimination Académique</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Détection automatique combinant note éliminatoire (&lt; 6/20) et absentéisme répété.
              </p>
            </div>
            <span className="px-3 py-1 bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25 rounded-lg text-xs font-semibold tabular-nums">
              {earlyWarnings.length} dossiers identifiés
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider border-b border-border bg-muted/30">
                <tr>
                  <th className="px-5 py-3.5">Étudiant</th>
                  <th className="px-5 py-3.5">Module Concerné</th>
                  <th className="px-5 py-3.5">Épreuve</th>
                  <th className="px-5 py-3.5">Absences Cours</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {earlyWarnings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-xs text-muted-foreground">
                      Aucun étudiant en situation d’alerte précoce. Assiduité et résultats conformes.
                    </td>
                  </tr>
                ) : (
                  earlyWarnings.map((row: any, idx: number) => (
                    <tr key={`${row.student_id}-${idx}`} className="hover:bg-muted/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-foreground text-sm flex items-center gap-2">
                          <User className="w-4 h-4 text-primary" />
                          <span>{cleanUtf8Text(row.student_name || `Étudiant #${row.student_id}`)}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          CNE : {row.student_cne || `N138080${row.student_id}`}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-foreground">{cleanUtf8Text(row.module)}</td>
                      <td className="px-5 py-3.5">
                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-primary/10 text-primary border border-primary/20">
                          {row.exam_or_cc === 'exam' ? 'Examen Final' : 'Contrôle Continu'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-[#A31F24] dark:text-[#E57376] tabular-nums">
                        {row.course_absences} séance(s)
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!row.student_id) {
                              toast.error('Identifiant étudiant introuvable pour cet avertissement.');
                              return;
                            }
                            try {
                              await api.post(`/admin/reservistes/${row.student_id}/notify-email`, {
                                subject: `Avertissement d'assiduité — ${cleanUtf8Text(row.module)}`,
                                message: `Vous cumulez ${row.course_absences} absence(s) en ${cleanUtf8Text(row.module)}. Merci de régulariser votre situation auprès de la scolarité.`,
                              });
                              toast.success(`Avertissement officiel envoyé à ${row.student_name || 'l’étudiant'}.`);
                            } catch (err: any) {
                              toast.error(err?.response?.data?.message || 'Erreur lors de l’envoi de l’avertissement.');
                            }
                          }}
                          className="px-3.5 py-1.5 bg-[#C88A1B]/12 hover:bg-[#C88A1B]/20 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/30 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Avertir
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 2: DISCIPLINE ── */}
      {activeTab === 'discipline' && (
        <div className="bg-card border border-border rounded-2xl erp-surface overflow-hidden p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div>
              <h3 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
                <ShieldAlert className="w-4 h-4 text-[#A31F24]" />
                <span>Étudiants Dépassant le Seuil de Discipline (≥ {disciplineThreshold}h)</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Cas d’absentéisme majeur soumis à convocation devant le conseil de discipline.
              </p>
            </div>
            <span className="px-3 py-1 bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border border-[#A31F24]/25 rounded-lg text-xs font-semibold tabular-nums">
              {disciplineCases.length} convocations requises
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider border-b border-border bg-muted/30">
                <tr>
                  <th className="px-5 py-3.5">Étudiant</th>
                  <th className="px-5 py-3.5">Filière</th>
                  <th className="px-5 py-3.5">Volume d’Absence</th>
                  <th className="px-5 py-3.5">Motif</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {disciplineCases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-xs text-muted-foreground">
                      Aucun dossier disciplinaire au-dessus du seuil configuré ({disciplineThreshold}h).
                    </td>
                  </tr>
                ) : (
                  disciplineCases.map((d: any) => (
                    <tr key={d.id} className="hover:bg-muted/40 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-foreground text-sm">{d.student}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">CNE : {d.cne}</div>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-foreground">{d.filiere}</td>
                      <td className="px-5 py-3.5">
                        <span className="px-2.5 py-0.5 bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border border-[#A31F24]/20 rounded-md font-mono font-bold text-xs tabular-nums">
                          {d.hours}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted-foreground max-w-sm">{d.reason}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleConvoquer(d.student)}
                          className="px-3.5 py-1.5 bg-[#A31F24] hover:bg-[#8B1A1F] text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Convoquer
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 3: PENDING JUSTIFICATIONS ── */}
      {activeTab === 'justifications' && (
        <div className="bg-card border border-border rounded-2xl erp-surface overflow-hidden p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div>
              <h3 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
                <Clock className="w-4 h-4 text-[#C88A1B]" />
                <span>Justificatifs d’Absence en Attente de Validation</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Validation médicale et administrative ouvrant droit aux rattrapages.
              </p>
            </div>
            <span className="px-3 py-1 bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25 rounded-lg text-xs font-semibold tabular-nums">
              {justifications.length} demandes en cours
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider border-b border-border bg-muted/30">
                <tr>
                  <th className="px-5 py-3.5">Étudiant</th>
                  <th className="px-5 py-3.5">Filière & Module</th>
                  <th className="px-5 py-3.5">Motif</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5 text-right">Décision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {justifications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-xs text-muted-foreground">
                      Aucun justificatif en attente de traitement.
                    </td>
                  </tr>
                ) : (
                  justifications.map((j: any) => (
                    <tr key={j.id} className="hover:bg-muted/40 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-foreground text-sm">{cleanUtf8Text(j.student)}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-foreground text-xs">{cleanUtf8Text(j.module)}</div>
                        <div className="text-[11px] text-primary font-mono">{j.filiere}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted-foreground capitalize">{cleanUtf8Text(j.motif)}</td>
                      <td className="px-5 py-3.5 text-xs font-mono text-muted-foreground tabular-nums">{j.date}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleValidateJustification(j.id, j.student)}
                            className="px-3 py-1.5 bg-[#2A7B76] hover:bg-[#1F615D] text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Valider
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRejectJustification(j.id, j.student)}
                            className="px-3 py-1.5 bg-[#A31F24] hover:bg-[#8B1A1F] text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Rejeter
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 4: VACATAIRE WORKLOAD MONITOR (Live from cockpit.vacataire_load) ── */}
      {activeTab === 'vacataires' && (
        <div className="bg-card border border-border rounded-2xl erp-surface overflow-hidden p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div>
              <h3 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
                <Briefcase className="w-4 h-4 text-[#2A7B76]" />
                <span>Suivi des Plafonds Horaires — Enseignants Vacataires</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Contrôle des heures déclarées par contrat vis-à-vis du plafond réglementaire (retenue IGR 17 % CGI Art. 73-II-F).
              </p>
            </div>
            <Link
              to="/vacataires"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-secondary transition-colors"
            >
              <span>Gérer les Vacataires</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {vacataireLoad.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              Aucun contrat de vacation enregistré pour la période en cours.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {vacataireLoad.map((v) => {
                const pct = Math.min(100, Math.round((v.ratio || 0) * 100));
                const isOverCap = v.ratio >= 0.9;
                return (
                  <div key={v.id} className="p-4 rounded-xl border border-border bg-muted/25 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-foreground truncate">{v.name || `Contrat #${v.id}`}</span>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[10px] font-bold uppercase border',
                          isOverCap
                            ? 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border-[#A31F24]/25'
                            : 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border-[#2A7B76]/25',
                        )}
                      >
                        {isOverCap ? 'Plafond Proche' : v.status || 'Actif'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground font-mono tabular-nums">
                      <span>{v.hours}h réalisées</span>
                      <span>Plafond : {v.cap}h ({pct}%)</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-border overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          isOverCap ? 'bg-[#A31F24]' : pct >= 70 ? 'bg-[#C88A1B]' : 'bg-[#2A7B76]',
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7B76]" />
                      <span>Calcul horaire synchronisé en base SQL</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
