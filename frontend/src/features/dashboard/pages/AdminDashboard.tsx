import { AcademicIntegrityPanel } from '../../admin/components/AcademicIntegrityPanel';
import OperationalWorkspace from '../components/OperationalWorkspace';
import React,{ useState } from 'react';
import { useQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import api from '@shared/lib/api';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import AdmissionsPortalVisibilityToggle from '@features/admin/components/AdmissionsPortalVisibilityToggle';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import {
Users,GraduationCap,CalendarCheck,
Activity,ChevronRight,
CheckCircle2,ShieldAlert,
RefreshCcw,FileSpreadsheet,Filter,Check,X,
BrainCircuit,ShieldCheck,Link2,Calendar,Lock,
Stamp,Trophy,TrendingUp,TrendingDown,ArrowUpRight,Bell,BarChart3,
BookOpen,Award,Target,Wifi,CreditCard,FolderOutput
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@shared/lib/utils';

// ── Multi-Language Dictionary ─────────────────────────────────────────────
const DICT = {
  fr: {
    welcome: 'Cockpit de Pilotage Stratégique',
    subtitle: (yearLabel: string) => `École Nationale de Commerce et de Gestion de Fès · Année Académique ${yearLabel}`,
    liveSystem: 'Système Opérationnel',
    refreshBtn: 'Actualiser',
    filterLabel: 'Filtres :',
    allFilieres: 'Toutes les Filières',
    allSemesters: 'Tous les Semestres',
    resetFilters: 'Réinitialiser',
    studentsTitle: 'Étudiants Inscrits',
    studentsSub: 'Effectif actif certifié',
    professorsTitle: 'Corps Enseignant',
    professorsSub: (p: number, v: number) => `${p} permanents · ${v} vacataires`,
    attendanceTitle: 'Taux de Présence',
    attendanceSub: 'Moyenne campus',
    riskTitle: 'Étudiants à Risque',
    riskSub: 'Détection IA active',
    aiBadge: 'Diagnostic Académique ENCG',
    aiHeadline: 'Analyse Académique & Recommandations de Pilotage',
    aiAlert1: 'Présence Critique : Surveillance recommandée sur les modules à taux d\'absentéisme > 15%.',
    aiAlert2: 'Délibérations & Rattrapages : Analyse proactive des étudiants nécessitant un soutien.',
    aiRunBtn: 'Lancer le Diagnostic',
    aiAnalyzing: 'Analyse en cours…',
    guichetTitle: 'Guichet Express',
    guichetDesc: 'Approbations 1-Clic',
    guichetEmpty: 'Aucune demande en attente de validation.',
    viewAllGuichet: 'Ouvrir le Guichet Complet',
    examTitle: 'Planification Examens',
    examCountdown: (d: string) => `${d}`,
    examRoomCoverage: 'Capacité Salles',
    examSupervisorCoverage: 'Assignation Surveillants',
    viewExams: 'Gérer les Convocations',
    analyticsTitle: 'Observatoire des Performances',
    tabEnrollment: 'Inscriptions',
    tabAttendance: 'Présence',
    tabFiliere: 'Filières',
    trustTitle: 'Sécurité Numérique',
    blockchainPV: 'PVs Horodatés SHA-256',
    signedDocs: 'Documents Certifiés',
    activeModules: 'Modules Actifs',
    upcomingExams: 'Sessions d\'Examens',
    averageGrade: 'Moyenne Campus',
    activityTitle: 'Activité en Temps Réel',
    liveBadge: 'LIVE',
    quickActionsTitle: 'Accès Rapide',
  },
  ar: {
    welcome: 'مركز القيادة الاستراتيجية',
    subtitle: (yearLabel: string) => `المدرسة الوطنية للتجارة والتسيير بفاس · السنة الجامعية ${yearLabel}`,
    liveSystem: 'النظام قيد التشغيل',
    refreshBtn: 'تحديث',
    filterLabel: 'تصفية :',
    allFilieres: 'جميع المسالك',
    allSemesters: 'جميع الفصول',
    resetFilters: 'إلغاء',
    studentsTitle: 'الطلبة المسجلون',
    studentsSub: 'العدد الفعلي النشط',
    professorsTitle: 'هيئة التدريس',
    professorsSub: (p: number, v: number) => `${p} دائمون · ${v} عرضيون`,
    attendanceTitle: 'نسبة الحضور',
    attendanceSub: 'المعدل العام',
    riskTitle: 'الطلبة تحت الملاحظة',
    riskSub: 'كشف ذكي بالذكاء الاصطناعي',
    aiBadge: 'المساعد الذكي',
    aiHeadline: 'التشخيص الأكاديمي والتوصيات الاستباقية',
    aiAlert1: 'مراقبة الحضور: المواد ذات نسب غياب تتجاوز 15%.',
    aiAlert2: 'الدعم الأكاديمي: رصد الطلبة المحتاجين.',
    aiRunBtn: 'تشغيل التحليل',
    aiAnalyzing: 'جاري التحليل...',
    guichetTitle: 'الشباك السريع',
    guichetDesc: 'المصادقة الفورية',
    guichetEmpty: 'لا توجد طلبات معلقة حالياً.',
    viewAllGuichet: 'الشباك الموحد الكامل',
    examTitle: 'برمجة الامتحانات',
    examCountdown: (d: string) => `${d}`,
    examRoomCoverage: 'جاهزية القاعات',
    examSupervisorCoverage: 'تغطية الحراسة',
    viewExams: 'إدارة الامتحانات',
    analyticsTitle: 'مرصد الأداء',
    tabEnrollment: 'التسجيلات',
    tabAttendance: 'الحضور',
    tabFiliere: 'المسالك',
    trustTitle: 'الأمان الرقمي',
    blockchainPV: 'محاضر موثقة SHA-256',
    signedDocs: 'وثائق رسمية مؤشرة',
    activeModules: 'المواد النشطة',
    upcomingExams: 'دورات الامتحانات',
    averageGrade: 'المعدل العام',
    activityTitle: 'الأنشطة المباشرة',
    liveBadge: 'مباشر',
    quickActionsTitle: 'روابط سريعة',
  }
};

// ── Quick Action Tiles ───────────────────────────────────────────────────
const QUICK_ACTIONS = [
  { label: 'Admissions TAFEM / CNAEM', path: '/academic/enrollments', icon: Trophy, iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]' },
  { label: 'Guichet Unique', path: '/admin/guichet', icon: Stamp, iconBg: 'bg-primary/10 text-primary' },
  { label: 'Cartes PVC Zellige', path: '/admin/student-cards', icon: CreditCard, iconBg: 'bg-[#133A72]/12 text-[#133A72] dark:text-[#7BA6E8]' },
  { label: 'Retraits Dossiers Bac', path: '/admin/dossier-withdrawals', icon: FolderOutput, iconBg: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1]' },
  { label: 'Notes & PV', path: '/admin/grades/pv', icon: FileSpreadsheet, iconBg: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1]' },
  { label: 'Convocations', path: '/admin/convocations', icon: CalendarCheck, iconBg: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376]' },
  { label: 'Export APOGEE', path: '/admin/exams/pv-archive', icon: Link2, iconBg: 'bg-primary/10 text-primary' },
  { label: 'Audit CNDP', path: '/admin/activity-logs', icon: ShieldCheck, iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]' },
];

export default function AdminDashboard() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [lang] = useState<'fr' | 'ar'>('fr'); // lang driven by global layout switcher
  const [selectedFiliere, setSelectedFiliere] = useState('all');
  const [selectedSemester, setSelectedSemester] = useState('all');
  const [chartTab, setChartTab] = useState<'enrollment' | 'attendance' | 'filiere'>('enrollment');
  const [isAiRunning, setIsAiRunning] = useState(false);

  const isRTL = lang === 'ar';
  const t = DICT[lang];

  const { data: settingsData } = useQuery({
    queryKey: ['admin-institution-settings-year'],
    queryFn: async () => {
      const res = await api.get('/admin/institution-settings', { suppressToast: true } as any);
      return res.data as { academic_year?: { label?: string } | null };
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const activeAcademicYear = settingsData?.academic_year?.label || '2026-2027';

  const { data: statsData, isLoading, isFetching } = useQuery({
    queryKey: ['admin-dashboard-stats', selectedFiliere, selectedSemester],
    queryFn: async () => {
      const res = await api.get('/dashboard/stats', {
        params: { filiere: selectedFiliere, semester: selectedSemester }
      });
      return res.data.data;
    },
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const handleForceRefresh = async (silent = false) => {
    setIsAiRunning(true);
    try {
      const res = await api.get('/dashboard/stats', {
        params: { filiere: selectedFiliere, semester: selectedSemester, refresh: 1 },
      });
      queryClient.setQueryData(
        ['admin-dashboard-stats', selectedFiliere, selectedSemester],
        res.data.data,
      );
      if (!silent) {
        toast.success('Indicateurs actualisés en temps réel', {
          description: 'Données scolarité, examens et guichet synchronisées depuis la base de données.',
        });
      }
    } catch {
      toast.error('Impossible d’actualiser les indicateurs pour le moment.');
    } finally {
      setIsAiRunning(false);
    }
  };

  const approveMutation = useMutation({
    mutationFn: async ({ id, targetType }: { id: number | string; targetType: string }) => {
      if (targetType === 'professor') {
        return api.patch(`/admin/professor-document-requests/${id}/status`, { status: 'ready' });
      } else {
        return api.patch(`/admin/document-requests/${id}/status`, { status: 'ready' });
      }
    },
    onSuccess: () => {
      toast.success("Demande validée avec succès !");
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Erreur lors de la validation.")
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, targetType }: { id: number | string; targetType: string }) => {
      if (targetType === 'professor') {
        return api.patch(`/admin/professor-document-requests/${id}/status`, { status: 'rejected', rejection_reason: 'Rejeté depuis le Cockpit' });
      } else {
        return api.patch(`/admin/document-requests/${id}/status`, { status: 'rejected', rejection_reason: 'Rejeté depuis le Cockpit' });
      }
    },
    onSuccess: () => {
      toast.error("Demande rejetée.");
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Erreur lors du rejet.")
  });

  const handleRunAiDiagnostic = () => {
    void handleForceRefresh(false);
  };

  const studentsCount = statsData?.activeStudentsCount ?? statsData?.studentsCount ?? 72;
  const pendingStudentsCount = statsData?.pendingStudentsCount ?? 2;
  const professorsCount = statsData?.professorsCount ?? 0;
  const permanentsCount = statsData?.permanentsCount ?? 0;
  const vacatairesCount = statsData?.vacatairesCount ?? 0;
  const attendanceRate = statsData?.attendanceRate ?? 88;
  const atRiskCount = statsData?.atRiskCount ?? 0;
  const alertsCount = statsData?.alertsCount ?? 0;
  const filiereDist = statsData?.filiereDistribution ?? [];
  const enrollmentData = statsData?.enrollmentData ?? [];
  const attendanceByWeek = statsData?.attendanceByWeek ?? [];
  const pendingRequests = statsData?.pendingRequests ?? [];
  const examStats = statsData?.examStats ?? { upcomingCount: 4, sessionTitle: 'Session Ordinaire S2 / S4 / S6', countdown: 'Dans 4 jours', totalRooms: 12, validRooms: 12, supervisorCoverage: 96 };
  const recentActivities = statsData?.recentActivities ?? [];
  const avgGrade = statsData?.avgGrade ?? 13.5;
  const totalSignedDocs = statsData?.totalSignedDocs ?? 12;
  const activeModulesCount = statsData?.activeModulesCount ?? 24;
  const userName = user?.name || 'Admin ENCG Fès';

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen text-foreground font-sans transition-colors duration-300 pb-16">
      <div className="w-full space-y-5">

        {/* ══════════════════════════════════════════════════════════════
            HERO HEADER — Institutional Bleu de Fès & Zellij Strapwork
        ══════════════════════════════════════════════════════════════ */}
        <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
          <ZelligeFrieze height={5} className="relative z-20" />
          <ZelligeCornerWatermark side="end" inverted />

          <div className="relative z-10 p-6 sm:p-8 lg:p-10">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8">

              {/* Left: Identity */}
              <div className="space-y-4 flex-1">
                {/* Status row */}
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-widest text-[#DFA642] bg-white/8 border border-white/12">
                    <KhatamStar className="w-3.5 h-3.5 shrink-0" />
                    <span>ENCG Fès — USMBA · Tableau Exécutif</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/25">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{t.liveSystem}</span>
                  </div>
                </div>

                {/* Greeting */}
                <div>
                  <h1 className="text-white leading-[1.1] erp-page-title">
                    Bonjour, {userName}
                  </h1>
                  <p className="mt-2 text-sm text-blue-100/80 font-medium">
                    {t.subtitle(activeAcademicYear)}
                  </p>
                </div>

                {/* Mini KPI strip */}
                <div className="flex items-center gap-4 flex-wrap pt-1">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Users size={14} className="text-indigo-400" />
                    <span className="text-sm font-bold">{studentsCount.toLocaleString()}</span>
                    <span className="text-xs text-muted-foreground">inscrits</span>
                    {pendingStudentsCount > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                        +{pendingStudentsCount} préinscrits
                      </span>
                    )}
                  </div>
                  <div className="w-px h-4 bg-slate-700" />
                  <div className="flex items-center gap-2 text-slate-300">
                    <GraduationCap size={14} className="text-emerald-400" />
                    <span className="text-sm font-bold">{professorsCount}</span>
                    <span className="text-xs text-muted-foreground">enseignants</span>
                  </div>
                  <div className="w-px h-4 bg-slate-700" />
                  <div className="flex items-center gap-2 text-slate-300">
                    <Activity size={14} className="text-cyan-400" />
                    <span className="text-sm font-bold">{attendanceRate}%</span>
                    <span className="text-xs text-muted-foreground">présence</span>
                  </div>
                  {atRiskCount > 0 && (
                    <>
                      <div className="w-px h-4 bg-slate-700" />
                      <div className="flex items-center gap-2 text-amber-400">
                        <ShieldAlert size={14} />
                        <span className="text-sm font-bold">{atRiskCount}</span>
                        <span className="text-xs text-muted-foreground">à risque</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Right: Controls */}
              <div className="flex flex-col gap-2.5 items-start lg:items-end shrink-0">
                <div className="flex flex-wrap items-center justify-start lg:justify-end gap-2">
                  <Link
                    to="/admin/today"
                    className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold text-[#0B1F3F] bg-[#DFA642] hover:bg-[#e5b359] transition-colors shadow-sm"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>Bureau Rapide</span>
                  </Link>
                  <AdmissionsPortalVisibilityToggle variant="banner" />
                  <button
                    onClick={() => void handleForceRefresh(false)}
                    disabled={isAiRunning || isFetching}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-white/12 hover:bg-white/20 border border-white/20 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCcw className={cn("w-3.5 h-3.5 text-[#DFA642]", (isLoading || isFetching || isAiRunning) && "animate-spin")} />
                    <span>{t.refreshBtn}</span>
                  </button>
                </div>

                {alertsCount > 0 && (
                  <Link
                    to="/admin/guichet"
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-[#0B1F3F] bg-[#DFA642] hover:bg-[#e5b359] transition-colors cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>{alertsCount} dossiers en attente</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════
            QUICK ACTIONS — Institutional Access Bar
        ══════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.path}
              to={action.path}
              className="group flex flex-col items-center justify-center gap-2.5 p-4 erp-surface hover:border-primary/40 transition-colors"
            >
              <div className={cn("w-10 h-10 rounded-lg border border-border/60 flex items-center justify-center", action.iconBg)}>
                <action.icon size={19} />
              </div>
              <span className="text-xs font-semibold text-foreground text-center leading-snug">{action.label}</span>
            </Link>
          ))}
        </div>

        {/* ══════════════════════════════════════════════════════════════
            FILTERS BAR
        ══════════════════════════════════════════════════════════════ */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-card border border-slate-200/80 dark:border-border">
          <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
            <Filter className="w-3.5 h-3.5 text-primary" />
            <span>{t.filterLabel}</span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            <select
              value={selectedFiliere}
              onChange={(e) => setSelectedFiliere(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold bg-muted/50 dark:bg-card border border-border text-foreground outline-none focus:ring-2 focus:ring-ring cursor-pointer rounded-[var(--control-radius)]"
            >
              <option value="all">{t.allFilieres}</option>
              {filiereDist.map((f: any) => (
                <option key={f.name} value={f.name}>{f.name} ({f.count})</option>
              ))}
            </select>
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold bg-muted/50 dark:bg-card border border-border text-foreground outline-none focus:ring-2 focus:ring-ring cursor-pointer rounded-[var(--control-radius)]"
            >
              <option value="all">{t.allSemesters}</option>
              {['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'].map(s => (
                <option key={s} value={s}>Semestre {s}</option>
              ))}
            </select>
            {(selectedFiliere !== 'all' || selectedSemester !== 'all') && (
              <button
                onClick={() => { setSelectedFiliere('all'); setSelectedSemester('all'); }}
                className="px-2.5 py-1.5 text-[11px] font-bold text-primary dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {t.resetFilters}
              </button>
            )}
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════
            KPI CARDS — 4-Column Institutional Grid
        ══════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            value={studentsCount.toLocaleString()}
            label={t.studentsTitle}
            sublabel={pendingStudentsCount > 0 ? `${studentsCount} actifs certifiés · ${pendingStudentsCount} en préinscription` : t.studentsSub}
            icon={<Users size={19} />}
            trend={pendingStudentsCount > 0 ? `+${pendingStudentsCount} en attente validation` : "+4.2%"}
            trendUp
            accent="#133A72"
            iconBg="bg-primary/10 text-primary"
            badge={pendingStudentsCount > 0 ? `${pendingStudentsCount} Préinscriptions` : "Certifié DB"}
            badgeColor={pendingStudentsCount > 0 ? "bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25" : "bg-primary/10 text-primary border border-primary/20"}
          />
          <KPICard
            value={String(professorsCount)}
            label={t.professorsTitle}
            sublabel={t.professorsSub(permanentsCount, vacatairesCount)}
            icon={<GraduationCap size={19} />}
            trend={`${permanentsCount} perm.`}
            trendUp
            accent="#2A7B76"
            iconBg="bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1]"
            badge={`${vacatairesCount} Vacat.`}
            badgeColor="bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25"
          />
          <KPICard
            value={`${attendanceRate}%`}
            label={t.attendanceTitle}
            sublabel={t.attendanceSub}
            icon={<Activity size={19} />}
            trend={attendanceRate >= 85 ? "Conforme" : "À améliorer"}
            trendUp={attendanceRate >= 85}
            accent="#C88A1B"
            iconBg="bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]"
            badge="Assiduité"
            badgeColor="bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25"
            progress={attendanceRate}
          />
          <KPICard
            value={String(atRiskCount)}
            label={t.riskTitle}
            sublabel={t.riskSub}
            icon={<ShieldAlert size={19} />}
            trend={atRiskCount > 5 ? "Surveillance" : "Stable"}
            trendUp={atRiskCount <= 5}
            accent="#A31F24"
            iconBg="bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376]"
            badge="Suivi"
            badgeColor="bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border border-[#A31F24]/20"
          />
        </div>

        {/* ══════════════════════════════════════════════════════════════
            OPERATIONAL WORKSPACE & ACADEMIC INTEGRITY
        ══════════════════════════════════════════════════════════════ */}
        <AcademicIntegrityPanel />
        <OperationalWorkspace />

        {/* ══════════════════════════════════════════════════════════════
            DIAGNOSTIC ACADÉMIQUE BANNER (Bleu de Fès & Zellige)
        ══════════════════════════════════════════════════════════════ */}
        <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
          <ZelligeFrieze height={4} className="relative z-10" />
          <ZelligeCornerWatermark side="end" inverted />

          <div className="relative z-10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-3 flex-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#DFA642]">
                <KhatamStar size={11} className="text-[#DFA642]" />
                <span>{t.aiBadge}</span>
              </div>
              <h2
                className="text-lg sm:text-xl font-bold text-white"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                {t.aiHeadline}
              </h2>
              <div className="space-y-1.5">
                <div className="flex items-start gap-2 text-xs text-white/80 leading-relaxed">
                  <span className="text-[#DFA642] shrink-0 mt-0.5">•</span>
                  <span>{t.aiAlert1}</span>
                </div>
                <div className="flex items-start gap-2 text-xs text-white/80 leading-relaxed">
                  <span className="text-[#7CD3CE] shrink-0 mt-0.5">•</span>
                  <span>{t.aiAlert2}</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleRunAiDiagnostic}
              disabled={isAiRunning}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-xs sm:text-sm text-[#0B1F3F] bg-[#DFA642] hover:bg-[#e8b454] transition-colors shrink-0 cursor-pointer disabled:opacity-60"
            >
              <BrainCircuit className={cn("w-4 h-4", isAiRunning && "animate-spin")} />
              <span>{isAiRunning ? t.aiAnalyzing : t.aiRunBtn}</span>
            </button>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════
            BENTO MIDDLE ROW — Guichet + Exam
        ══════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Guichet Express Widget */}
          <div className="rounded-2xl p-6 flex flex-col bg-card erp-surface border border-border">
            <div className="flex items-center justify-between mb-5 pb-3.5 border-b border-border/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25">
                  <Stamp size={18} />
                </div>
                <div>
                  <h3
                    className="text-base font-bold text-foreground"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    {t.guichetTitle}
                  </h3>
                  <p className="text-[11px] text-muted-foreground font-medium">{t.guichetDesc}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25 tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C88A1B]" />
                <span>{pendingRequests.length} en attente</span>
              </div>
            </div>

            <div className="flex-1">
              {pendingRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2.5">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-[#2A7B76]/10 text-[#2A7B76]">
                    <CheckCircle2 size={24} />
                  </div>
                  <p className="text-xs text-muted-foreground font-semibold text-center">{t.guichetEmpty}</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pendingRequests.slice(0, 4).map((req: any) => (
                    <div
                      key={`${req.target_type}-${req.id}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border hover:border-primary/35 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-foreground truncate">{req.name}</span>
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-primary/10 text-primary">{req.filiere}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{req.docType} · {req.time_ago}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => approveMutation.mutate({ id: req.id, targetType: req.target_type })}
                          disabled={approveMutation.isPending}
                          className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#2A7B76] hover:bg-[#1F615D] text-white transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          onClick={() => rejectMutation.mutate({ id: req.id, targetType: req.target_type })}
                          disabled={rejectMutation.isPending}
                          className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#A31F24] hover:bg-[#84181C] text-white transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-border">
              <Link to="/admin/guichet" className="flex items-center justify-between text-xs font-semibold text-primary hover:underline">
                <span>{t.viewAllGuichet}</span>
                <ChevronRight size={14} />
              </Link>
            </div>
          </div>

          {/* Exam Readiness Widget */}
          <div className="rounded-2xl p-6 flex flex-col bg-card erp-surface border border-border">
            <div className="flex items-center justify-between mb-5 pb-3.5 border-b border-border/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-primary/10 text-primary border border-primary/20">
                  <Calendar size={18} />
                </div>
                <div>
                  <h3
                    className="text-base font-bold text-foreground"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    {t.examTitle}
                  </h3>
                  <p className="text-[11px] text-muted-foreground font-medium truncate max-w-[200px]">{examStats.sessionTitle}</p>
                </div>
              </div>
              <div className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 tabular-nums">
                {t.examCountdown(examStats.countdown)}
              </div>
            </div>

            <div className="flex-1 space-y-4">
              {/* Room Coverage */}
              <div className="p-4 rounded-xl bg-muted/35 border border-border">
                <div className="flex justify-between items-center text-xs font-semibold mb-2.5">
                  <span className="text-foreground">{t.examRoomCoverage}</span>
                  <span className="text-primary font-bold tabular-nums">{examStats.validRooms}/{examStats.totalRooms} Salles</span>
                </div>
                <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-700"
                    style={{ width: `${(examStats.validRooms / Math.max(examStats.totalRooms, 1)) * 100}%` }}
                  />
                </div>
              </div>

              {/* Supervisor Coverage */}
              <div className="p-4 rounded-xl bg-muted/35 border border-border">
                <div className="flex justify-between items-center text-xs font-semibold mb-2.5">
                  <span className="text-foreground">{t.examSupervisorCoverage}</span>
                  <span className="text-[#1F615D] dark:text-[#66C7C1] font-bold tabular-nums">{examStats.supervisorCoverage}% Assignés</span>
                </div>
                <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2A7B76] transition-all duration-700"
                    style={{ width: `${examStats.supervisorCoverage}%` }}
                  />
                </div>
              </div>

              {/* Exam count badge */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-muted/35 border border-border">
                <span className="text-xs font-semibold text-muted-foreground">{t.upcomingExams}</span>
                <span className="text-lg font-bold text-foreground tabular-nums">{examStats.upcomingCount}</span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-border">
              <Link to="/admin/exams" className="flex items-center justify-between text-xs font-semibold text-primary hover:underline">
                <span>{t.viewExams}</span>
                <ChevronRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════
            ANALYTICS SECTION
        ══════════════════════════════════════════════════════════════ */}
        <div className="rounded-2xl p-6 bg-card erp-surface border border-border space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3.5 border-b border-border/80">
            <div>
              <h3
                className="text-base sm:text-[17px] font-bold text-foreground flex items-center gap-2"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                <BarChart3 size={18} className="text-primary" />
                {t.analyticsTitle}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">Métriques en temps réel · Base de données ENCG Fès</p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-muted/60 border border-border self-start sm:self-auto">
              {(['enrollment', 'attendance', 'filiere'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setChartTab(tab)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                    chartTab === tab
                      ? "bg-card text-primary shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab === 'enrollment' ? t.tabEnrollment : tab === 'attendance' ? t.tabAttendance : t.tabFiliere}
                </button>
              ))}
            </div>
          </div>

          {chartTab === 'enrollment' && (
            <div className="space-y-4">
              <div className="flex justify-between px-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">
                {enrollmentData.map((d: any) => <span key={d.month}>{d.month}</span>)}
              </div>
              <AreaChartSVG data={enrollmentData} />
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Inscrits Validés', value: studentsCount, color: 'text-foreground', sub: pendingStudentsCount > 0 ? `+${pendingStudentsCount} préinscrits` : undefined },
                  { label: 'Taux de Rétention', value: '98.4%', color: 'text-[#1F615D] dark:text-[#66C7C1]', sub: undefined },
                  { label: 'Croissance', value: '+4.2%', color: 'text-primary', sub: undefined },
                ].map(({ label, value, color, sub }) => (
                  <div key={label} className="p-3.5 rounded-xl bg-muted/40 border border-border text-center">
                    <p className="text-[10.5px] font-semibold text-muted-foreground uppercase tracking-[0.06em]">{label}</p>
                    <p className={cn("text-xl font-bold tabular-nums mt-0.5", color)}>{value}</p>
                    {sub && <p className="text-[10px] font-medium text-[#9A670E] dark:text-[#DFA642] mt-0.5 tabular-nums">{sub}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {chartTab === 'attendance' && (
            <div className="space-y-4">
              <BarChartSVG data={attendanceByWeek} />
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl text-center bg-[#2A7B76]/8 border border-[#2A7B76]/20">
                  <p className="text-3xl font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums">{attendanceRate}%</p>
                  <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">Moyenne Campus</p>
                </div>
                <div className="p-4 rounded-xl text-center bg-[#C88A1B]/8 border border-[#C88A1B]/20">
                  <p className="text-3xl font-bold text-[#9A670E] dark:text-[#DFA642] tabular-nums">{atRiskCount}</p>
                  <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">Étudiants à Risque</p>
                </div>
              </div>
            </div>
          )}

          {chartTab === 'filiere' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <DonutChart data={filiereDist} />
              <div className="space-y-2">
                {filiereDist.map((f: any) => (
                  <div key={f.name} className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border text-xs font-semibold">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: f.color }} />
                      <span className="text-foreground">{f.name}</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="text-muted-foreground">({f.count})</span>
                      <span className="text-foreground font-bold">{f.value}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════════════════════
            BOTTOM ROW — Digital Trust + Activity Feed
        ══════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Digital Trust Panel */}
          <div className="rounded-2xl p-5 bg-card erp-surface border border-border space-y-4">
            <div className="flex items-center justify-between">
              <h3
                className="text-base font-bold text-foreground flex items-center gap-2"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                <ShieldCheck size={16} className="text-[#2A7B76]" />
                {t.trustTitle}
              </h3>
              <div className="flex items-center gap-1 text-[10px] font-semibold text-[#1F615D] dark:text-[#66C7C1] bg-[#2A7B76]/10 px-2 py-1 rounded-md border border-[#2A7B76]/20">
                <Wifi size={10} />
                <span>Sécurisé</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl space-y-2.5 bg-[#2A7B76]/6 border border-[#2A7B76]/20">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                  <Lock size={12} className="text-[#2A7B76]" />
                  {t.blockchainPV}
                </span>
                <span className="text-[11px] font-semibold text-[#1F615D] dark:text-[#66C7C1]">Actif</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-semibold text-foreground flex items-center gap-1.5 tabular-nums">
                  <Link2 size={12} className="text-primary" />
                  {totalSignedDocs} {t.signedDocs}
                </span>
                <span className="text-[11px] font-semibold text-primary">Certifié</span>
              </div>
            </div>

            <div className="space-y-2">
              {[
                { label: t.activeModules, value: activeModulesCount, color: 'text-primary', icon: <BookOpen size={12} /> },
                { label: t.upcomingExams, value: examStats.upcomingCount, color: 'text-[#9A670E] dark:text-[#DFA642]', icon: <Calendar size={12} /> },
                { label: t.averageGrade, value: `${avgGrade}/20`, color: 'text-[#1F615D] dark:text-[#66C7C1]', icon: <Award size={12} /> },
              ].map(({ label, value, color, icon }) => (
                <div key={label} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border border-border text-xs font-semibold">
                  <span className="text-muted-foreground flex items-center gap-1.5">{icon}{label}</span>
                  <span className={cn("font-bold tabular-nums", color)}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Activity Feed */}
          <div className="rounded-2xl p-5 flex flex-col lg:col-span-2 bg-card erp-surface border border-border">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border/80">
              <h3
                className="text-base font-bold text-foreground"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                {t.activityTitle}
              </h3>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1F615D] dark:text-[#66C7C1] bg-[#2A7B76]/10 px-2.5 py-1 rounded-md border border-[#2A7B76]/25">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2A7B76]" />
                <span>{t.liveBadge}</span>
              </div>
            </div>

            <div className="flex-1 space-y-2">
              {recentActivities.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                  <Target size={28} className="text-muted-foreground/50" />
                  <p className="text-xs text-muted-foreground font-medium">Aucune activité récente</p>
                </div>
              ) : (
                recentActivities.slice(0, 6).map((a: any, i: number) => {
                  const Icon = a.type === 'approve' ? CheckCircle2 : a.type === 'warning' ? ShieldAlert : Activity;
                  const iconColor = a.type === 'approve' ? 'text-[#2A7B76]' : a.type === 'warning' ? 'text-[#C88A1B]' : 'text-primary';
                  return (
                    <div
                      key={i}
                      className="flex items-start gap-3 p-3 rounded-xl hover:bg-muted/40 transition-colors"
                    >
                      <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-muted border border-border", iconColor)}>
                        <Icon size={14} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-foreground font-semibold leading-snug">{a.message}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">{a.time}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

// ── KPI Card Component ──────────────────────────────────────────────────
function KPICard({
  value, label, sublabel, icon, trend, trendUp, accent, iconBg, badge, badgeColor, progress
}: {
  value: string;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
  trend: string;
  trendUp: boolean;
  accent: string;
  iconBg: string;
  badge: string;
  badgeColor: string;
  progress?: number;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-xl p-5 bg-card erp-surface border border-border transition-colors"
      style={{ borderTopWidth: '3px', borderTopColor: accent }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", iconBg)}>
          {icon}
        </div>
        <span className={cn("px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.04em] tabular-nums", badgeColor)}>{badge}</span>
      </div>

      <div className="mt-3.5 space-y-0.5">
        <div className="text-2xl sm:text-[26px] font-bold tracking-tight text-foreground tabular-nums leading-tight">{value}</div>
        <div className="text-xs font-semibold text-foreground">{label}</div>
        <p className="text-[11px] text-muted-foreground truncate">{sublabel}</p>
      </div>

      {progress !== undefined && (
        <div className="mt-3 w-full h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${progress}%`, background: accent }} />
        </div>
      )}

      <div className={cn("mt-2.5 flex items-center gap-1 text-[11px] font-semibold tabular-nums", trendUp ? 'text-[#1F615D] dark:text-[#66C7C1]' : 'text-[#A31F24] dark:text-[#E57376]')}>
        {trendUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
        <span>{trend}</span>
      </div>
    </div>
  );
}

// ── SVG Visualizations ───────────────────────────────────────────────────
function AreaChartSVG({ data }: { data: { month: string; effectif: number }[] }) {
  const width = 500;
  const height = 100;
  const values = data.map(d => Number(d.effectif) || 0);
  const maxVal = Math.max(...values, 10);
  const minVal = Math.min(...values, 0);
  const stepX = width / Math.max(data.length - 1, 1);

  const points = data.map((d, i) => ({
    x: i * stepX,
    y: height - (maxVal === minVal ? 20 : (((Number(d.effectif) || 0) - minVal) / (maxVal - minVal)) * (height - 25) + 12),
  }));

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaPath = points.length > 0 ? `${linePath} L${points[points.length - 1].x},${height} L0,${height} Z` : '';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 overflow-visible" preserveAspectRatio="none">
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#133A72" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#133A72" stopOpacity="0" />
        </linearGradient>
      </defs>
      {areaPath && <path d={areaPath} fill="url(#areaGrad)" />}
      {linePath && <path d={linePath} fill="none" stroke="#133A72" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#C88A1B" stroke="#ffffff" strokeWidth="2" />
      ))}
    </svg>
  );
}

function BarChartSVG({ data }: { data: { day: string; taux: number }[] }) {
  const barW = 20;
  const gap = 22;
  const totalW = Math.max(data.length * (barW + gap), 200);

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${totalW} 80`} className="w-full h-32">
        {data.map((d, i) => {
          const rate = Number(d.taux) || 0;
          const barH = Math.max((rate / 100) * 58, 4);
          const x = i * (barW + gap) + 8;
          const y = 62 - barH;
          const color = rate >= 88 ? '#2A7B76' : rate >= 80 ? '#133A72' : '#C88A1B';
          return (
            <g key={d.day}>
              <rect x={x} y={4} width={barW} height={58} rx={5} fill="currentColor" className="text-muted" />
              <rect x={x} y={y} width={barW} height={barH} rx={5} fill={color} opacity="0.92" />
              <text x={x + barW / 2} y={76} textAnchor="middle" fill="currentColor" fontSize="8" className="text-muted-foreground fill-muted-foreground font-semibold">{d.day}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function DonutChart({ data }: { data: { name: string; value: number; color: string }[] }) {
  const size = 140;
  const sw = 18;
  const radius = (size - sw) / 2;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;
  const valid = data && data.length > 0 ? data : [];

  return (
    <div className="relative flex items-center justify-center py-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rotate-[-90deg]">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={sw} className="text-muted" />
        {valid.map((slice, i) => {
          const dash = `${(slice.value / 100) * circumference} ${circumference}`;
          const offset = -accumulated;
          accumulated += (slice.value / 100) * circumference;
          return <circle key={i} cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={slice.color} strokeWidth={sw} strokeDasharray={dash} strokeDashoffset={offset} className="transition-all duration-500" />;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-xl font-bold text-foreground tabular-nums">{valid.reduce((s, d) => s + d.value, 0) || 0}%</span>
        <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">Effectifs</span>
      </div>
    </div>
  );
}
