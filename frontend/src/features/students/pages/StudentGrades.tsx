import React,{ useState,useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
CheckCircle2,
FlaskConical,
Download,
AlertCircle,
Award,
BookOpen,
BarChart3,
Scale,
Clock,
X,
Send,
Eye,
EyeOff,
Search,
GraduationCap,
Info,
ShieldCheck,
Archive,
Layers
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Cell,
} from 'recharts';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import { useQuery } from '@tanstack/react-query';
import api from '@shared/lib/api';
import { useAuthStore } from '@stores/authStore';
import { Spinner } from '@shared/components/ui/Spinner';
import LmdLegend from '@shared/components/academic/LmdLegend';
import LmdBadge from '@shared/components/academic/LmdBadge';
import EmptyState from '@shared/components/ui/EmptyState';
import { decisionLabel,normalizeDecision } from '@shared/lib/lmd';
import { toast } from 'sonner';
import LmdWhatIfSimulatorModal from '../components/LmdWhatIfSimulatorModal';

function cleanMojibake(str?: string | null): string {
  if (!str) return '';
  return str
    .replace(/Ã©/g, 'é')
    .replace(/Ã¨/g, 'è')
    .replace(/Ã‰/g, 'É')
    .replace(/Ãˆ/g, 'È')
    .replace(/Ã /g, 'à')
    .replace(/Ã¢/g, 'â')
    .replace(/Ãª/g, 'ê')
    .replace(/Ã®/g, 'î')
    .replace(/Ã´/g, 'ô')
    .replace(/Ã»/g, 'û')
    .replace(/Ã§/g, 'ç')
    .replace(/Ã¯/g, 'ï')
    .replace(/Ã«/g, 'ë')
    .replace(/Ã¼/g, 'ü')
    .replace(/Ã¶/g, 'ö')
    .replace(/Ã¤/g, 'ä')
    .replace(/â€™/g, '’')
    .replace(/Â«/g, '«')
    .replace(/Â»/g, '»')
    .replace(/Â°/g, '°');
}

export default function StudentGrades() {
  const user = useAuthStore((state) => state.user);
  const { i18n } = useTranslation(['students', 'common']);
  const isRtl = i18n.language === 'ar';

  const [academicYearId, setAcademicYearId] = useState('');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['student-grades', user?.institution_id, user?.id, academicYearId],
    queryFn: () => api.get('/student-portal/grades', {params: academicYearId ? {academic_year_id: academicYearId} : {}}).then(res => res.data)
  });

  const { data: appealsData, refetch: refetchAppeals } = useQuery({
    queryKey: ['student-grade-appeals', user?.institution_id, user?.id],
    queryFn: () => api.get('/student-portal/grade-appeals', { suppressToast: true } as any)
      .then(res => res.data.data)
  });

  // Confidential privacy mode toggle (default revealed)
  const [isRevealed, setIsRevealed] = useState(true);
  const [judge, setJudge] = useState<{ verdict?: string; explanation_fr?: string; explanation_ar?: string } | null>(null);
  const [judgeLoading, setJudgeLoading] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'validated' | 'retake' | 'failed'>('all');

  // Interactive Simulator Modal state
  const [simulatorModalOpen, setSimulatorModalOpen] = useState(false);

  // Modal Réclamation LMD 48h
  const [appealModalOpen, setAppealModalOpen] = useState(false);
  const [selectedModuleForAppeal, setSelectedModuleForAppeal] = useState<any>(null);
  const [appealReasonType, setAppealReasonType] = useState('erreur_materielle');
  const [appealReasonDetails, setAppealReasonDetails] = useState('');
  const [submittingAppeal, setSubmittingAppeal] = useState(false);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');

  // Raw data extraction
  const grades = useMemo(() => {
    if (!data) return [];
    return Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);
  }, [data]);

  const overallAvg = useMemo(() => {
    if (!data || data.overall_average === undefined || data.overall_average === null) return null;
    return Number(data.overall_average);
  }, [data]);

  const overallDecision = useMemo(() => {
    if (data?.overall_decision) return data.overall_decision;
    if (overallAvg !== null) {
      if (overallAvg >= 16) return 'TRÈS BIEN';
      if (overallAvg >= 14) return 'BIEN';
      if (overallAvg >= 12) return 'ASSEZ BIEN';
      if (overallAvg >= 10) return 'PASSABLE';
      return 'AJOURNÉ';
    }
    return null;
  }, [data, overallAvg]);



  const totalModules = useMemo(() => {
    return data?.total_modules || grades.length;
  }, [data, grades]);

  const validatedModules = useMemo(() => {
    if (data?.validated_modules !== undefined) return Number(data.validated_modules);
    return grades.filter((g: any) => (g.moyenne_finale ?? g.moyenne_normale ?? 0) >= 10).length;
  }, [data, grades]);

  const retakeModules = useMemo(() => {
    return grades.filter((g: any) => {
      const s = g.moyenne_finale ?? g.moyenne_normale;
      return s !== null && s !== undefined && s >= 6 && s < 10;
    }).length;
  }, [grades]);

  // Available semesters list
  const availableSemesters = useMemo(() => {
    const set = new Set<string>();
    grades.forEach((g: any) => {
      const s = String(g.semester_number || g.semester || '').toUpperCase();
      if (s) set.add(s.replace(/^S/i, ''));
    });
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [grades]);

  // Semesters summary from backend (with archive and deliberation status)
  const semestersSummary = useMemo(() => {
    return Array.isArray(data?.semesters_summary) ? data.semesters_summary : [];
  }, [data]);

  const currentSemesterCode = useMemo(() => {
    return data?.current_semester || 'S5';
  }, [data]);

  const activeSemSummary = useMemo(() => {
    if (selectedSemester === 'all') return null;
    return semestersSummary.find(
      (s: any) => s.semester?.toUpperCase() === selectedSemester?.toUpperCase()
    );
  }, [semestersSummary, selectedSemester]);

  // Contextual metrics adapting to the selected semester or global view
  const displayAvg = useMemo(() => {
    if (activeSemSummary && activeSemSummary.average !== null && activeSemSummary.average !== undefined) {
      return Number(activeSemSummary.average);
    }
    return overallAvg;
  }, [activeSemSummary, overallAvg]);

  const displayDecision = useMemo(() => {
    if (activeSemSummary) {
      if (activeSemSummary.mention) return activeSemSummary.mention;
      if (displayAvg !== null) {
        if (displayAvg >= 16) return 'TRÈS BIEN';
        if (displayAvg >= 14) return 'BIEN';
        if (displayAvg >= 12) return 'ASSEZ BIEN';
        if (displayAvg >= 10) return 'PASSABLE';
        return 'AJOURNÉ';
      }
    }
    return overallDecision;
  }, [activeSemSummary, displayAvg, overallDecision]);

  const displayValidatedModules = useMemo(() => {
    if (activeSemSummary) return activeSemSummary.validated_modules ?? 0;
    return validatedModules;
  }, [activeSemSummary, validatedModules]);

  const displayTotalModules = useMemo(() => {
    if (activeSemSummary) return activeSemSummary.total_modules ?? 0;
    return totalModules;
  }, [activeSemSummary, totalModules]);

  const displayRetakeModules = useMemo(() => {
    if (activeSemSummary) return activeSemSummary.retake_modules ?? 0;
    return retakeModules;
  }, [activeSemSummary, retakeModules]);

  // Filtered grades based on semester, search, and status
  const filteredGrades = useMemo(() => {
    return grades.filter((g: any) => {
      // Semester
      if (selectedSemester !== 'all') {
        const sem = String(g.semester_number || g.semester || '').toUpperCase();
        if (!sem.includes(selectedSemester.toUpperCase())) return false;
      }
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = String(g.module_name || g.module?.name || '').toLowerCase();
        const code = String(g.module_code || g.module?.code || '').toLowerCase();
        if (!name.includes(q) && !code.includes(q)) return false;
      }
      // Status
      const total = g.moyenne_finale !== null && g.moyenne_finale !== undefined 
        ? Number(g.moyenne_finale) 
        : (g.moyenne_normale !== null && g.moyenne_normale !== undefined ? Number(g.moyenne_normale) : null);
      if (statusFilter === 'validated') {
        return total !== null && total >= 10;
      }
      if (statusFilter === 'retake') {
        return total !== null && total >= 6 && total < 10;
      }
      if (statusFilter === 'failed') {
        return total !== null && total < 6;
      }
      return true;
    });
  }, [grades, selectedSemester, searchQuery, statusFilter]);

  const moduleChartData = useMemo(() => {
    return filteredGrades
      .map((g: any, idx: number) => {
        const score =
          g.moyenne_finale !== null && g.moyenne_finale !== undefined
            ? Number(g.moyenne_finale)
            : g.moyenne_normale !== null && g.moyenne_normale !== undefined
              ? Number(g.moyenne_normale)
              : null;
        if (score === null || Number.isNaN(score)) return null;
        const fullName = cleanMojibake(g.module_name || g.module?.name || `Module ${idx + 1}`);
        const rawCode = cleanMojibake(g.module_code || g.module?.code || '');
        const shortLabel = rawCode || (fullName.length > 14 ? `${fullName.slice(0, 12)}…` : fullName);
        return {
          code: shortLabel,
          name: fullName,
          semester: String(g.semester_number || g.semester || '').toUpperCase(),
          score: Number(score.toFixed(2)),
          fill:
            score >= 14
              ? '#2A7B76'
              : score >= 10
                ? '#133A72'
                : score >= 6
                  ? '#C88A1B'
                  : '#A31F24',
        };
      })
      .filter((item: any): item is NonNullable<typeof item> => item !== null)
      .slice(0, 14);
  }, [filteredGrades]);

  const avgGaugePct = displayAvg !== null ? Math.min(100, Math.max(0, (displayAvg / 20) * 100)) : 0;
  const avgGaugeCircumference = 2 * Math.PI * 34;
  const avgGaugeStrokeColor =
    displayAvg === null
      ? '#94A3B8'
      : displayAvg >= 14
        ? '#2A7B76'
        : displayAvg >= 10
          ? '#DFA642'
          : '#F87171';

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModuleForAppeal) return;
    setSubmittingAppeal(true);
    const reasonFull = `[${appealReasonType.toUpperCase()}] ${appealReasonDetails.trim()}`;
    try {
      await api.post('/student-portal/grade-appeals', {
        module_id: selectedModuleForAppeal.module_id || selectedModuleForAppeal.id,
        assessment_id: Number(selectedAssessmentId),
        reason_category: appealReasonType,
        student_justification: reasonFull,
      });
      toast.success('Réclamation enregistrée et transmise à l\'enseignant responsable !');
      setAppealModalOpen(false);
      setSelectedModuleForAppeal(null);
      setAppealReasonDetails('');
      refetchAppeals();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Erreur lors du dépôt de la réclamation.';
      toast.error(msg);
    } finally {
      setSubmittingAppeal(false);
    }
  };

  const handleRunAiJudge = async () => {
    setJudgeLoading(true);
    try {
      const res = await api.post('/v1/student-portal/ai/lmd-judge', { 
        question: 'Est-ce que je valide mon semestre selon les règles officielles ENCG ?' 
      });
      setJudge(res.data);
      toast.success('Analyse du jury LMD générée avec succès !');
    } catch {
      toast.error("Le simulateur LMD n'a pas pu traiter la demande. Veuillez réessayer ultérieurement.");
    } finally {
      setJudgeLoading(false);
    }
  };

  const appealsList = appealsData?.appeals ?? [];
  const appealTargets = appealsData?.appeal_targets ?? [];
  const selectedTarget = appealTargets.find((target: any) => String(target.assessment_id) === selectedAssessmentId);

  if (isLoading) {
    return (
      <div className="flex flex-col h-[55vh] items-center justify-center gap-3">
        <Spinner size="lg" />
        <p className="text-xs font-bold text-muted-foreground tracking-wide uppercase">Chargement des résultats de délibération...</p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="p-8 max-w-2xl mx-auto text-center space-y-4 font-sans bg-card rounded-2xl border border-border shadow-sm mt-8">
        <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/40 rounded-2xl flex items-center justify-center mx-auto text-rose-500 border border-rose-200 dark:border-rose-900">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold text-foreground dark:text-white">Impossible de charger vos notes</h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
          Une erreur temporaire est survenue lors de la synchronisation avec le serveur Apogée. Vos notes restent sécurisées et seront disponibles dès le rétablissement de la liaison.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="px-5 py-2.5 rounded-xl bg-[#1a3673] text-white font-bold text-xs shadow-md hover:bg-[#082663] transition-all cursor-pointer"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div data-testid="student-grades-page" className="space-y-6 sm:space-y-8 font-sans animate-in fade-in duration-500 text-foreground max-w-7xl mx-auto pb-12">
      <label className="block text-sm font-medium">Année universitaire
        <select aria-label="Année universitaire" value={academicYearId} onChange={event => setAcademicYearId(event.target.value)} className="ms-3 border border-input bg-background p-2 rounded-[var(--control-radius)]">
          <option value="">Année active</option>{(data?.available_years || []).map((year: any) => <option key={year.id} value={year.id}>{year.label}</option>)}
        </select>
      </label>
      {data?.integrity_pending && <p role="status" className="rounded-lg border border-warning bg-card p-3 text-sm">Certaines évaluations historiques sont en cours de vérification par la scolarité. Elles ne sont pas remplacées par des zéros.</p>}
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-primary dark:text-white flex items-center gap-2.5 erp-page-title">
              <Award className="w-7 h-7 text-[#C88A1B]" /> Performance Académique & Décisions LMD
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Régime LMD ENCG Fès • Seuil de validation V ≥ 10.00/20 • Seuil éliminatoire &lt; 6.00/20
          </p>
        </div>

        {/* Privacy Eye Toggle */}
        <button
          onClick={() => setIsRevealed(!isRevealed)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl border border-border bg-card shadow-xs hover:bg-muted/50 dark:hover:bg-slate-800/60 text-xs font-bold text-slate-700 dark:text-foreground transition-all cursor-pointer self-start md:self-auto"
          title={isRevealed ? "Masquer les notes pour confidentialité" : "Afficher toutes mes notes"}
        >
          {isRevealed ? <EyeOff className="w-4 h-4 text-slate-400" /> : <Eye className="w-4 h-4 text-primary" />}
          <span>{isRevealed ? "Mode Confidentiel" : "Révéler les notes"}</span>
        </button>
      </div>
      
      {/* ── Institutional Hero Banner (Bleu de Fès & Zellige) ── */}
      <div className="bg-gradient-to-br from-[#0B1F3F] via-[#133A72] to-[#0B1F3F] rounded-2xl text-white shadow-sm border border-[#C88A1B]/25 relative overflow-hidden">
        <ZelligeFrieze />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-6 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="space-y-4 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 text-[#DFA642] border border-[#DFA642]/30 flex items-center gap-1.5 shadow-xs">
              <KhatamStar className="w-3 h-3 text-[#DFA642]" /> Procès-Verbal Officiel Certifié
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#2A7B76]/30 text-emerald-200 border border-[#2A7B76]/50">
              {data?.academic_year_label || 'Année 2026/2027'}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#C88A1B]/20 text-amber-200 border border-[#C88A1B]/40 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Guichet LMD 48h Actif
            </span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight" lang={isRtl ? 'ar' : 'fr'}>
              Relevé de Notes & Décisions de Jury
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/90 font-medium leading-relaxed mt-1.5">
              CC 1 (25%) + CC 2 (25%) + Examen Final (50%) — Compensation semestrielle automatique sous réserve d'aucune note éliminatoire (&lt; 6.0/20).
            </p>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              data-testid="lmd-simulator"
              onClick={() => setSimulatorModalOpen(true)}
              className="bg-[#DFA642] hover:bg-[#eab85c] text-[#0B1F3F] px-4 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <FlaskConical className="w-4 h-4 text-[#0B1F3F]" /> Simulateur LMD & IA
            </button>

            <button 
              onClick={() => {
                const tid = toast.loading('Génération du relevé officiel PDF certifié...');
                api.get('/student-portal/transcript/pdf', { responseType: 'blob' })
                  .then(res => {
                    const url = window.URL.createObjectURL(new Blob([res.data]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', 'Releve_Notes_Officiel_ENCG_Fes.pdf');
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    toast.success('Relevé officiel téléchargé avec succès !', { id: tid });
                  })
                  .catch(() => toast.error('Erreur lors du téléchargement du relevé.', { id: tid }));
              }}
              className="bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 border border-white/20 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-blue-200" /> Relevé Officiel (PDF)
            </button>

            <button 
              onClick={() => {
                const tid = toast.loading("Génération de l'attestation de réussite...");
                api.get('/student-portal/attestation-reussite/pdf', { responseType: 'blob' })
                  .then(res => {
                    const url = window.URL.createObjectURL(new Blob([res.data]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', 'Attestation_Reussite_ENCG.pdf');
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    toast.success('Attestation de réussite téléchargée !', { id: tid });
                  })
                  .catch(() => toast.error("Attestation accessible après validation complète de l'année.", { id: tid }));
              }}
              className="bg-[#2A7B76] hover:bg-[#236763] text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 border border-emerald-300/25 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-100" /> Attestation de Réussite
            </button>
          </div>
        </div>

        {/* Hero Right Widget - Circular LMD Average Gauge */}
        <div className="bg-white/[0.08] p-5 sm:p-6 rounded-2xl border border-white/15 shrink-0 min-w-[295px] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-[#DFA642] uppercase tracking-widest">
              {activeSemSummary ? `Moyenne ${activeSemSummary.semester}` : 'Moyenne Globale Cursus'}
            </span>
            <span className={cn(
              "px-2 py-0.5 rounded-full text-[9px] font-bold border",
              activeSemSummary?.is_archived
                ? "bg-slate-900/70 text-slate-200 border-white/15"
                : "bg-white/10 text-white border-white/15"
            )}>
              {activeSemSummary ? (activeSemSummary.is_archived ? 'Archivé' : 'En cours') : 'Cycle Normal'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Circular SVG Gauge */}
            <div className="relative w-[84px] h-[84px] shrink-0">
              <svg viewBox="0 0 84 84" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle cx="42" cy="42" r="34" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="7" />
                <circle
                  cx="42"
                  cy="42"
                  r="34"
                  fill="none"
                  stroke={isRevealed ? avgGaugeStrokeColor : '#64748B'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={avgGaugeCircumference}
                  strokeDashoffset={
                    isRevealed
                      ? avgGaugeCircumference * (1 - avgGaugePct / 100)
                      : avgGaugeCircumference
                  }
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-black text-white tabular-nums">
                  {isRevealed ? `${Math.round(avgGaugePct)}%` : '••%'}
                </span>
                <span className="text-[8px] font-bold uppercase tracking-wider text-blue-200/80">
                  LMD
                </span>
              </div>
            </div>

            <div className="flex-1 text-left">
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-bold text-white tracking-tight tabular-nums">
                  {isRevealed ? (displayAvg !== null ? displayAvg.toFixed(2) : '—') : (displayAvg !== null ? '••••' : '—')}
                </span>
                <span className="text-base font-bold text-blue-200">/ 20</span>
              </div>
              <div className={cn(
                "mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border",
                displayAvg !== null && displayAvg >= 10
                  ? "bg-[#2A7B76]/30 border-emerald-300/40 text-emerald-200"
                  : displayAvg !== null
                    ? "bg-rose-500/20 border-rose-400/40 text-rose-200"
                    : "bg-slate-500/20 border-slate-400/40 text-slate-200"
              )}>
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {displayAvg !== null
                    ? (displayAvg >= 10 ? `MENTION ${displayDecision}` : 'SESSION RATTRAPAGE')
                    : 'DÉLIBÉRATION EN COURS'}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-blue-100/90">
            <span>Modules Validés :</span>
            <span className="font-bold text-white tabular-nums">{isRevealed ? `${displayValidatedModules} / ${displayTotalModules}` : '•• / ••'}</span>
          </div>
        </div>
        </div>
      </div>

      {/* ── 4 Executive KPI Metric Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Moyenne & Mention */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
              {activeSemSummary ? `Moyenne ${activeSemSummary.semester}` : 'Moyenne Globale'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-[#1a3673] dark:text-white">
              {isRevealed ? (displayAvg !== null ? displayAvg.toFixed(2) : '—') : '••••'}
            </span>
            <span className="text-xs font-bold text-slate-400">/ 20</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-border">
            <span className="font-bold text-muted-foreground">Mention officielle :</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              {displayAvg !== null && displayAvg >= 10 ? displayDecision : '—'}
            </span>
          </div>
        </div>

        {/* Card 2: Taux de Réussite */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">Taux de Réussite</span>
            <div className="w-8 h-8 rounded-xl bg-primary/5 dark:bg-blue-950/50 text-primary flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-primary dark:text-blue-400">
              {isRevealed ? `${displayTotalModules > 0 ? Math.round((displayValidatedModules / displayTotalModules) * 100) : 0}%` : '••%'}
            </span>
            <span className="text-xs font-bold text-slate-400">({displayValidatedModules}/{displayTotalModules} validés)</span>
          </div>
          <div className="space-y-1 pt-1 border-t border-border">
            <div className="w-full bg-muted dark:bg-card rounded-full h-1.5 overflow-hidden">
              <div 
                className="bg-primary h-full rounded-full transition-all duration-500"
                style={{ width: `${displayTotalModules > 0 ? Math.min(100, Math.round((displayValidatedModules / displayTotalModules) * 100)) : 0}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 font-bold">
              <span>Progression de validation</span>
              <span>{displayTotalModules > 0 ? Math.round((displayValidatedModules / displayTotalModules) * 100) : 0}%</span>
            </div>
          </div>
        </div>

        {/* Card 3: Modules Validés */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">Statut des Modules</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400">
              {isRevealed ? `${displayValidatedModules}` : '•'}
            </span>
            <span className="text-xs font-bold text-slate-400">/ {displayTotalModules} Validés</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-border">
            <span className="text-muted-foreground font-bold">Rattrapage :</span>
            <span className={cn("font-bold px-2 py-0.5 rounded-full text-[10px]", displayRetakeModules > 0 ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700")}>
              {displayRetakeModules > 0 ? `${displayRetakeModules} à repasser` : '0 module'}
            </span>
          </div>
        </div>

        {/* Card 4: Statut Délibération & Jury */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
              {activeSemSummary?.is_archived ? 'Archivage Académique' : 'Jury & Délibération'}
            </span>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center",
              activeSemSummary?.is_archived 
                ? "bg-muted dark:bg-card text-muted-foreground dark:text-foreground"
                : "bg-purple-50 dark:bg-purple-950/50 text-purple-600"
            )}>
              {activeSemSummary?.is_archived ? <Archive className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            </div>
          </div>
          <div>
            <span className="text-lg font-bold text-[#1a3673] dark:text-white block">
              {activeSemSummary 
                ? (activeSemSummary.is_archived ? 'Semestre Archivé' : 'Évaluation en Cours')
                : 'Cursus S1 ➔ S5'}
            </span>
            <span className="text-[11px] text-muted-foreground font-medium truncate block">
              {activeSemSummary 
                ? (activeSemSummary.is_archived ? `Réf: ${activeSemSummary.pv_reference}` : 'Session Ordinaire 2026/2027')
                : 'Cycle Normal ENCG Fès'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-border">
            <span className="text-muted-foreground font-bold">Statut légal :</span>
            {activeSemSummary?.is_archived ? (
              <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5" /> PV Clôturé
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-bold text-[#C88A1B] text-[11px]">
                <span className="w-2 h-2 rounded-full bg-[#C88A1B]" /> Guichet 48h Actif
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Interactive Module Performance Chart (Recharts + LMD Thresholds) ── */}
      {moduleChartData.length > 0 && (
        <div className="bg-card rounded-2xl p-6 border border-border shadow-xs space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0B1F3F]/10 dark:bg-blue-950/60 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Profil des Notes par Module — Seuils Réglementaires LMD
                </h3>
                <p className="text-[11px] text-muted-foreground font-medium">
                  Visualisation interactive avec lignes de validation (10/20) et seuil éliminatoire (6/20)
                </p>
              </div>
            </div>

            {/* Quick Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'all', label: 'Tous' },
                { id: 'validated', label: 'Validés (≥10)' },
                { id: 'retake', label: 'Rattrapage (6-10)' },
                { id: 'failed', label: 'Éliminatoire (<6)' },
              ] as const).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border",
                    statusFilter === pill.id
                      ? "bg-[#0B1F3F] text-white border-[#0B1F3F] dark:bg-[#2A7B76] dark:border-[#2A7B76]"
                      : "bg-muted/50 text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {!isRevealed ? (
            <div className="h-[240px] rounded-xl bg-muted/40 border border-dashed border-border flex flex-col items-center justify-center gap-3 text-center p-6">
              <EyeOff className="w-7 h-7 text-muted-foreground" />
              <div>
                <p className="text-sm font-bold text-foreground">Graphique masqué (Mode Confidentiel)</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Révélez vos notes pour inspecter la courbe de performance par module.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRevealed(true)}
                className="px-4 py-2 rounded-xl bg-[#0B1F3F] text-white text-xs font-bold hover:bg-[#133A72] transition-colors cursor-pointer"
              >
                Révéler les notes
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={moduleChartData} margin={{ top: 14, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                    <XAxis
                      dataKey="code"
                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 20]}
                      ticks={[0, 6, 10, 14, 20]}
                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(19, 58, 114, 0.06)' }}
                      contentStyle={{
                        backgroundColor: '#0B1F3F',
                        borderColor: 'rgba(223, 166, 66, 0.35)',
                        borderRadius: '12px',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                      formatter={(val: any) => [`${Number(val).toFixed(2)} / 20`, 'Note Finale']}
                      labelFormatter={(_label: any, payload: any) => payload?.[0]?.payload?.name || _label}
                    />
                    <ReferenceLine
                      y={10}
                      stroke="#2A7B76"
                      strokeDasharray="5 4"
                      strokeWidth={1.5}
                      label={{ value: 'Validation 10/20', position: 'insideTopRight', fill: '#2A7B76', fontSize: 10, fontWeight: 700 }}
                    />
                    <ReferenceLine
                      y={6}
                      stroke="#A31F24"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      label={{ value: 'Seuil éliminatoire 6/20', position: 'insideBottomRight', fill: '#A31F24', fontSize: 10, fontWeight: 700 }}
                    />
                    <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={42}>
                      {moduleChartData.map((entry: any, index: number) => (
                        <Cell key={`grade-bar-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground pt-1 border-t border-border">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#2A7B76]" /> Bien / Très Bien (≥ 14)</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#133A72]" /> Validé (10 – 13.99)</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#C88A1B]" /> Rattrapage (6 – 9.99)</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#A31F24]" /> Éliminatoire (&lt; 6)</span>
                </div>
                <span className="tabular-nums">{moduleChartData.length} module(s) affiché(s)</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Academic Cursus Progression Pipeline (S1 to S5) ── */}
      {semestersSummary.length > 0 && (
        <div className="bg-card rounded-2xl p-6 border border-slate-200/80 dark:border-border shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-primary/5 dark:bg-blue-950/50 text-primary flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1a3673] dark:text-white">
                  Historique Académique & Cursus LMD (S1 ➔ {currentSemesterCode})
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  Cycle Normal ENCG • 4 semestres archivés & délibérés • {currentSemesterCode} en cours d'évaluation
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                {data?.total_credits_earned || 150} / 150 ECTS Acquis
              </span>
            </div>
          </div>

          {/* Interactive Semester Step Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {semestersSummary.map((s: any) => {
              const isSelected = selectedSemester.toUpperCase() === s.semester.toUpperCase();
              return (
                <button
                  key={s.semester}
                  onClick={() => setSelectedSemester(s.semester)}
                  className={cn(
                    "p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden group",
                    isSelected
                      ? "bg-[#1a3673] text-white border-[#1a3673] shadow-md ring-2 ring-blue-500/30"
                      : "bg-muted/50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/60 hover:bg-muted dark:hover:bg-slate-800 hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={cn(
                      "text-xs font-bold",
                      isSelected ? "text-white" : "text-[#1a3673] dark:text-white"
                    )}>
                      {s.semester}
                    </span>
                    {s.is_archived ? (
                      <span className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1",
                        isSelected ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-700 text-muted-foreground dark:text-foreground"
                      )}>
                        <Archive className="w-2.5 h-2.5" /> Archivé
                      </span>
                    ) : (
                      <span className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1",
                        isSelected ? "bg-emerald-400 text-[#1a3673]" : "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                      )}>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Actif
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1 my-0.5">
                    <span className={cn(
                      "text-lg font-mono font-bold",
                      isSelected ? "text-amber-300" : "text-emerald-600 dark:text-emerald-400"
                    )}>
                      {isRevealed ? (s.average !== null ? Number(s.average).toFixed(2) : '—') : '••••'}
                    </span>
                    <span className={cn(
                      "text-[10px] font-bold",
                      isSelected ? "text-blue-200" : "text-slate-400"
                    )}>
                      / 20
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-slate-200/50 dark:border-slate-700/50">
                    <span className={isSelected ? "text-blue-200" : "text-slate-400"}>
                      {s.academic_year}
                    </span>
                    <span className={cn(
                      "font-bold",
                      isSelected ? "text-emerald-300" : "text-slate-700 dark:text-foreground"
                    )}>
                      {s.mention || s.decision || 'Validé'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* AI Judge Result Box (if evaluated) */}
      {judge && (
        <div data-testid="lmd-judge-result" className="bg-card rounded-2xl p-6 sm:p-7 border border-primary/20 dark:border-primary shadow-sm space-y-2 animate-in fade-in">
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/5 dark:bg-indigo-950 text-primary dark:text-indigo-300 border border-primary/20 flex items-center gap-1.5">
              <Scale className="w-3 h-3 text-primary" /> Verdict Officiel du Moteur LMD
            </span>
            <button 
              onClick={() => setJudge(null)}
              className="text-slate-400 hover:text-muted-foreground text-xs font-bold cursor-pointer"
            >
              Fermer
            </button>
          </div>
          <h3 className="text-xl font-bold text-[#1a3673] dark:text-white">{judge.verdict}</h3>
          <p className="text-xs text-muted-foreground dark:text-foreground leading-relaxed font-medium">
            {isRtl ? judge.explanation_ar : judge.explanation_fr}
          </p>
        </div>
      )}

      {/* ── Main Grades Content Container ── */}
      <div className="bg-card rounded-2xl p-4 sm:p-8 shadow-xs border border-slate-200/80 dark:border-border space-y-4 sm:space-y-6">
        {/* Controls: Title + Search & Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-border">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#1a3673] dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary shrink-0" /> Détail des Modules & Éléments Pédagogiques
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Notes de contrôle continu, examen terminal et rattrapage — Recours sous 48h
            </p>
          </div>

          {/* Search + Status Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 sm:min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Rechercher un module..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs font-bold border border-border bg-muted/50 dark:bg-card text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-muted-foreground">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e: any) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs font-bold border border-border bg-muted/50 dark:bg-card text-slate-700 dark:text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
            >
              <option value="all">Tous les statuts</option>
              <option value="validated">Validés (≥ 10/20)</option>
              <option value="retake">Rattrapage (6 - 9.9/20)</option>
              <option value="failed">Éliminatoires (&lt; 6/20)</option>
            </select>
          </div>
        </div>

        {/* Semester Filter Pills */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 sm:flex-wrap">
          <span className="hidden sm:inline text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">Semestres :</span>
          <button
            onClick={() => setSelectedSemester('all')}
            className={cn(
              "shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
              selectedSemester === 'all'
                ? "bg-[#1a3673] text-white shadow-sm"
                : "bg-muted dark:bg-card text-muted-foreground dark:text-foreground hover:bg-slate-200 dark:hover:bg-slate-700"
            )}
          >
            Tous ({grades.length})
          </button>
          {availableSemesters.map((sem) => {
            const semCode = `S${sem}`;
            const count = grades.filter((g: any) => String(g.semester_number || g.semester || '').toUpperCase().includes(semCode)).length;
            const semInfo = semestersSummary.find((s: any) => s.semester?.toUpperCase() === semCode);
            const isArchived = semInfo ? semInfo.is_archived : (Number(sem) < (data?.current_semester_number ?? 5));
            return (
              <button
                key={sem}
                onClick={() => setSelectedSemester(semCode)}
                className={cn(
                  "shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2",
                  selectedSemester.toUpperCase() === semCode
                    ? "bg-[#1a3673] text-white shadow-sm"
                    : "bg-muted dark:bg-card text-muted-foreground dark:text-foreground hover:bg-slate-200 dark:hover:bg-slate-700"
                )}
              >
                <span>Semestre {sem}</span>
                {isArchived ? (
                  <span className={cn(
                    "text-[9px] px-1.5 py-0.2 rounded-full font-bold flex items-center gap-1",
                    selectedSemester.toUpperCase() === semCode 
                      ? "bg-white/20 text-white" 
                      : "bg-slate-200 dark:bg-slate-700 text-muted-foreground dark:text-foreground"
                  )}>
                    <Archive className="w-2.5 h-2.5" /> Archivé
                  </span>
                ) : (
                  <span className={cn(
                    "text-[9px] px-1.5 py-0.2 rounded-full font-bold flex items-center gap-1",
                    selectedSemester.toUpperCase() === semCode 
                      ? "bg-emerald-400 text-[#1a3673]" 
                      : "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                  )}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> En cours
                  </span>
                )}
                <span className={cn(
                  "text-[10px] px-1.5 py-0.2 rounded-full font-bold",
                  selectedSemester.toUpperCase() === semCode ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-700 text-muted-foreground dark:text-foreground"
                )}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Contextual Archive Banner when an archived semester is selected */}
        {activeSemSummary?.is_archived && (
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-[#1a3673] text-white rounded-2xl p-4 sm:p-5 border border-slate-700/80 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0 border border-white/10">
                <Archive className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-bold text-sm text-white">
                    Archives Académiques — {activeSemSummary.semester} ({activeSemSummary.academic_year})
                  </h4>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" /> PV Clôturé & Délibéré
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Semestre officiellement validé lors de la session de délibération ENCG (Réf. <span className="font-mono text-amber-300">{activeSemSummary.pv_reference}</span>). 
                  Moyenne semestrielle : <span className="font-bold text-white">{Number(activeSemSummary.average).toFixed(2)}/20 ({activeSemSummary.mention})</span> • 30 crédits ECTS capitalisés.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                const tid = toast.loading(`Génération du relevé certifié pour ${activeSemSummary.semester}...`);
                api.get(`/student-portal/transcript/pdf?semester=${activeSemSummary.semester}`, { responseType: 'blob' })
                  .then(res => {
                    const url = window.URL.createObjectURL(new Blob([res.data]));
                    const link = document.createElement('a');
                    link.href = url;
                    link.setAttribute('download', `Releve_Notes_${activeSemSummary.semester}_ENCG_Fes.pdf`);
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    toast.success(`Relevé officiel ${activeSemSummary.semester} téléchargé !`, { id: tid });
                  })
                  .catch(() => toast.error('Erreur lors du téléchargement du relevé.', { id: tid }));
              }}
              className="shrink-0 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Download className="w-4 h-4 text-amber-300" /> Relevé Officiel {activeSemSummary.semester} (PDF)
            </button>
          </div>
        )}

        {/* ── Mobile Grade Cards (< lg) ── */}
        <div className="lg:hidden space-y-3">
          {(!filteredGrades || filteredGrades.length === 0) ? (
            <EmptyState
              icon={AlertCircle}
              title="Aucun module ne correspond à vos critères"
              description="Modifiez votre recherche ou réinitialisez les filtres."
              actionLabel="Réinitialiser"
              onAction={() => {
                setSelectedSemester('all');
                setSearchQuery('');
                setStatusFilter('all');
              }}
            />
          ) : (
            filteredGrades.map((grade: any, idx: number) => {
              const total = grade.moyenne_finale !== null && grade.moyenne_finale !== undefined
                ? Number(grade.moyenne_finale)
                : (grade.moyenne_normale !== null && grade.moyenne_normale !== undefined ? Number(grade.moyenne_normale) : null);
              const rawDecision = grade.decision_finale || grade.decision_normale;
              const decision = rawDecision ? normalizeDecision(rawDecision, total || 0) : null;
              const code = decision ? decisionLabel(String(decision)) : null;
              const isPassing = total !== null && total >= 10;
              const isEliminated = total !== null && total < 6;
              const isRetake = total !== null && total >= 6 && total < 10;
              const cc1 = grade.cc1_note ?? grade.cc_note;
              const cc2 = grade.cc2_note ?? grade.cc_note;

              return (
                <div key={idx} className="rounded-2xl border border-border bg-muted/20 p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-foreground leading-snug">
                        {cleanMojibake(grade.module_name || grade.module?.name) || `Module ${idx + 1}`}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="text-[10px] font-mono font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                          {grade.module_code || grade.module?.code || `M-${idx + 101}`}
                        </span>
                        <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                          {grade.semester_number || grade.semester || 'S5'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className={cn(
                        "font-mono font-bold text-xl leading-none",
                        isPassing && "text-emerald-600 dark:text-emerald-400",
                        isRetake && "text-amber-600 dark:text-amber-400",
                        isEliminated && "text-rose-600 dark:text-rose-400",
                        total === null && "text-muted-foreground"
                      )}>
                        {isRevealed ? (total !== null ? Number(total).toFixed(2) : '—') : '••••'}
                      </div>
                      <div className="mt-1 flex justify-end">
                        {isRevealed ? (
                          total !== null && code ? (
                            <LmdBadge decision={code} score={total} />
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400 bg-muted px-2 py-0.5 rounded-full">En attente</span>
                          )
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 bg-muted px-2 py-0.5 rounded-full">Masqué</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 4-column compact grade breakdown */}
                  <div className="grid grid-cols-4 gap-1.5 bg-card/80 p-2 rounded-xl border border-border/60 text-center">
                    <div>
                      <div className="text-[9px] font-bold uppercase text-muted-foreground">CC 1</div>
                      <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                        {isRevealed ? (cc1 != null ? Number(cc1).toFixed(2) : '—') : '••'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-bold uppercase text-muted-foreground">CC 2</div>
                      <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                        {isRevealed ? (cc2 != null ? Number(cc2).toFixed(2) : '—') : '••'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-bold uppercase text-muted-foreground">Exam</div>
                      <div className="font-mono font-bold text-xs text-foreground mt-0.5">
                        {isRevealed ? (grade.exam_note != null ? Number(grade.exam_note).toFixed(2) : '—') : '••'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-bold uppercase text-muted-foreground">Rattr.</div>
                      <div className="font-mono font-bold text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                        {isRevealed ? (grade.rattrapage_note != null ? Number(grade.rattrapage_note).toFixed(2) : '—') : '••'}
                      </div>
                    </div>
                  </div>

                  {/* Appeal action row */}
                  <div className="flex justify-end">
                    {grade.is_archived ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-muted text-muted-foreground border border-border text-[11px] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> PV Clôturé
                      </span>
                    ) : (
                      <button
                        onClick={() => {
                          setSelectedAssessmentId('');
                          setSelectedModuleForAppeal(grade);
                          setAppealModalOpen(true);
                        }}
                        className="w-full py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                        disabled={!appealTargets.some((target: any) => String(target.module_id) === String(grade.module_id || grade.id))}
                      >
                        <Scale className="w-3.5 h-3.5" /> Déposer un recours (48h)
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ── Desktop Table Container (lg+) ── */}
        <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 text-[10px] font-bold text-muted-foreground uppercase tracking-wider border-b border-border">
                <th className="py-3.5 pl-4 pr-3">Élément de Module</th>
                <th className="py-3.5 px-3 text-center">CC 1 (25%)</th>
                <th className="py-3.5 px-3 text-center">CC 2 (25%)</th>
                <th className="py-3.5 px-3 text-center">Examen Final (50%)</th>
                <th className="py-3.5 px-3 text-center">Rattrapage</th>
                <th className="py-3.5 px-3 text-center">Moyenne Finale</th>
                <th className="py-3.5 px-3 text-center">Décision LMD</th>
                <th className="py-3.5 pr-4 pl-3 text-right">Recours 48h</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-card">
              {filteredGrades.map((grade: any, idx: number) => {
                const total = grade.moyenne_finale !== null && grade.moyenne_finale !== undefined 
                  ? Number(grade.moyenne_finale) 
                  : (grade.moyenne_normale !== null && grade.moyenne_normale !== undefined ? Number(grade.moyenne_normale) : null);
                const rawDecision = grade.decision_finale || grade.decision_normale;
                const decision = rawDecision ? normalizeDecision(rawDecision, total || 0) : null;
                const code = decision ? decisionLabel(String(decision)) : null;

                const isPassing = total !== null && total >= 10;
                const isEliminated = total !== null && total < 6;
                const isRetake = total !== null && total >= 6 && total < 10;
                
                return (
                  <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group">
                    {/* Module Title & Badges */}
                    <td className="py-3.5 pl-4 pr-3">
                      <div className="font-bold text-foreground dark:text-white text-sm">
                        {cleanMojibake(grade.module_name || grade.module?.name) || `Module ${idx + 1}`}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="text-[10px] font-mono font-bold text-slate-400 bg-muted dark:bg-card px-2 py-0.5 rounded-md">
                          {grade.module_code || grade.module?.code || `M-${idx + 101}`}
                        </span>
                        <span className="text-[10px] font-bold text-muted-foreground bg-muted dark:bg-card px-2 py-0.5 rounded-md">
                          {grade.semester_number || grade.semester || 'S5'}
                        </span>
                        {grade.is_archived ? (
                          <span className="text-[9px] font-bold text-muted-foreground bg-muted dark:bg-card border border-border dark:border-slate-700/60 px-1.5 py-0.2 rounded-md flex items-center gap-1">
                            <Archive className="w-2.5 h-2.5" /> {grade.academic_year || 'Archivé'}
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 px-1.5 py-0.2 rounded-md flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> En cours
                          </span>
                        )}
                      </div>
                    </td>

                    {/* CC 1 Note (25%) */}
                    <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-700 dark:text-foreground">
                      {isRevealed ? (
                        grade.cc1_note !== null && grade.cc1_note !== undefined 
                          ? `${Number(grade.cc1_note).toFixed(2)}` 
                          : (grade.cc_note !== null && grade.cc_note !== undefined ? `${Number(grade.cc_note).toFixed(2)}` : '—')
                      ) : '•••'}
                    </td>

                    {/* CC 2 Note (25%) */}
                    <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-700 dark:text-foreground">
                      {isRevealed ? (
                        grade.cc2_note !== null && grade.cc2_note !== undefined 
                          ? `${Number(grade.cc2_note).toFixed(2)}` 
                          : (grade.cc_note !== null && grade.cc_note !== undefined ? `${Number(grade.cc_note).toFixed(2)}` : '—')
                      ) : '•••'}
                    </td>

                    {/* Exam Note */}
                    <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-700 dark:text-foreground">
                      {isRevealed ? (
                        grade.exam_note !== null && grade.exam_note !== undefined 
                          ? `${Number(grade.exam_note).toFixed(2)}` 
                          : '—'
                      ) : '•••'}
                    </td>

                    {/* Rattrapage Note */}
                    <td className="py-3.5 px-3 text-center font-mono font-bold">
                      {isRevealed ? (
                        grade.rattrapage_note !== null && grade.rattrapage_note !== undefined ? (
                          <span className="text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950 px-2 py-0.5 rounded-md">
                            {Number(grade.rattrapage_note).toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )
                      ) : '•••'}
                    </td>

                    {/* Moyenne Finale */}
                    <td className="py-3.5 px-3 text-center font-mono font-bold text-base">
                      {isRevealed ? (
                        total !== null ? (
                          <span className={cn(
                            isPassing && "text-emerald-600 dark:text-emerald-400",
                            isRetake && "text-amber-600 dark:text-amber-400",
                            isEliminated && "text-rose-600 dark:text-rose-400"
                          )}>
                            {Number(total).toFixed(2)}
                          </span>
                        ) : '—'
                      ) : '••••'}
                    </td>

                    {/* Décision LMD */}
                    <td className="py-3.5 px-3 text-center">
                      <div className="flex justify-center">
                        {isRevealed ? (
                          total !== null && code ? (
                            <LmdBadge decision={code} score={total} />
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400 bg-muted dark:bg-card px-2.5 py-1 rounded-full">
                              En attente
                            </span>
                          )
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400 bg-muted dark:bg-card px-2.5 py-1 rounded-full">
                            Masqué
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Recours / Réclamation 48h */}
                    <td className="py-3.5 pr-4 pl-3 text-right">
                      {grade.is_archived ? (
                        <span 
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-muted dark:bg-slate-800/80 text-muted-foreground border border-border dark:border-slate-700/60 text-[11px] font-bold"
                          title="Semestre archivé : PV de délibération officiel scellé, aucun recours possible"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> PV Clôturé
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedAssessmentId('');
                            setSelectedModuleForAppeal(grade);
                            setAppealModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold transition-all cursor-pointer active:scale-95 shadow-2xs"
                          disabled={!appealTargets.some((target: any) => String(target.module_id) === String(grade.module_id || grade.id))}
                            title="Déposer un recours pendant la période publiée"
                        >
                          <Scale className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" /> Recours 48h
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* Empty state when no modules match filters */}
              {(!filteredGrades || filteredGrades.length === 0) && (
                <tr>
                  <td colSpan={8} className="py-12">
                    <EmptyState
                      icon={AlertCircle}
                      title="Aucun module ne correspond à vos critères"
                      description="Modifiez votre recherche ou réinitialisez les filtres pour afficher l'ensemble de vos éléments pédagogiques."
                      actionLabel="Réinitialiser tous les filtres"
                      onAction={() => { 
                        setSelectedSemester('all');
                        setSearchQuery('');
                        setStatusFilter('all');
                      }}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ── Official LMD Pedagogical Rules Footer ── */}
        <div className="pt-4 border-t border-border flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <LmdLegend />
          <div className="text-[11px] text-slate-400 flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>Seuil de validation : <strong>10.00/20</strong> • Note éliminatoire : <strong>&lt; 6.00/20</strong></span>
          </div>
        </div>
      </div>

      {/* ── Active Appeals Section (Guichet LMD 48h) ── */}
      {appealsList.length > 0 && (
        <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-border space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h2 className="text-lg font-bold text-[#1a3673] dark:text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-amber-600" /> Suivi de mes Réclamations de Notes (Guichet LMD 48h)
            </h2>
            <span className="px-3 py-1 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 rounded-full text-xs font-bold">
              {appealsList.length} Demande{appealsList.length > 1 ? 's' : ''} en cours
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {appealsList.map((appeal: any) => (
              <div key={appeal.id} className="p-5 rounded-2xl border border-slate-200/80 dark:border-border bg-slate-50/60 dark:bg-slate-800/40 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-sm text-foreground dark:text-white">
                      {appeal.module?.name || `Module #${appeal.module_id}`}
                    </h4>
                    <span className="text-[11px] font-bold text-slate-400">
                      Note initiale contestée : <strong className="text-slate-700 dark:text-foreground">{Number(appeal.original_grade).toFixed(2)} / 20</strong>
                    </span>
                  </div>
                  <span className={cn(
                    "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                    appeal.status === 'rectified' && "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
                    appeal.status === 'maintained' && "bg-slate-200 text-foreground dark:bg-slate-700 dark:text-foreground",
                    (appeal.status === 'submitted' || appeal.status === 'under_review') && "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  )}>
                    {appeal.status === 'rectified' ? `Note Rectifiée : ${Number(appeal.rectified_grade).toFixed(2)}/20` : 
                     appeal.status === 'maintained' ? 'Note Maintenue' : 'En Instruction (48h)'}
                  </span>
                </div>

                <p className="text-xs text-muted-foreground dark:text-foreground font-medium line-clamp-2">
                  <span className="font-bold">Motif invoqué :</span> {appeal.reason}
                </p>

                {appeal.resolution_notes && (
                  <div className="p-3 rounded-xl bg-card border border-border text-xs text-slate-700 dark:text-foreground">
                    <span className="font-bold text-[#1a3673] dark:text-blue-300">Avis du Professeur Responsable :</span> {appeal.resolution_notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Interactive LMD Simulator Modal ("What-If" Compensation & Rescue Plan) ── */}
      <LmdWhatIfSimulatorModal
        open={simulatorModalOpen}
        onClose={() => setSimulatorModalOpen(false)}
        grades={grades}
        selectedSemester={selectedSemester}
        currentSemesterCode={currentSemesterCode}
        judgeLoading={judgeLoading}
        onRunAiJudge={handleRunAiJudge}
      />

      {/* ── Grade Appeal Modal (Guichet 48h) ── */}
      {appealModalOpen && selectedModuleForAppeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-card rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-sm border border-border space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2 text-amber-600">
                <Scale className="w-5 h-5" />
                <h3 className="text-base font-bold text-foreground dark:text-white">Déposer un Recours de Note (48h)</h3>
              </div>
              <button 
                onClick={() => setAppealModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-muted-foreground cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Délais Réglementaires : 48 Heures Après Affichage
              </p>
              <p className="text-[11px] leading-relaxed">
                Conformément à la charte des examens de l'ENCG Fès, tout recours doit porter sur une erreur matérielle de report, de sommation ou d'omission d'une copie double.
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Module concerné</span>
              <p className="font-bold text-sm text-foreground dark:text-white">{cleanMojibake(selectedModuleForAppeal.module_name || selectedModuleForAppeal.module?.name)}</p>
              <p className="text-xs font-mono text-muted-foreground">
                Note actuelle enregistrée : <strong className="text-foreground">{selectedTarget ? Number(selectedTarget.value).toFixed(2) : '—'} / 20</strong>
              </p>
            </div>

            <form onSubmit={handleSubmitAppeal} className="space-y-4">
              <label className="block text-sm font-medium">Évaluation publiée
                <select required className="mt-1 w-full border border-border bg-background p-2.5 rounded-[var(--control-radius)]" value={selectedAssessmentId} onChange={e => setSelectedAssessmentId(e.target.value)}>
                  <option value="">Choisir l’évaluation concernée</option>
                  {appealTargets.filter((target: any) => String(target.module_id) === String(selectedModuleForAppeal.module_id || selectedModuleForAppeal.id)).map((target: any) => <option key={target.assessment_id} value={target.assessment_id}>{target.type} — {target.value}/20 · avant le {new Date(target.appeals_until).toLocaleString('fr-FR')}</option>)}
                </select>
              </label>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-foreground">Nature du Recours</label>
                <select
                  value={appealReasonType}
                  onChange={(e) => setAppealReasonType(e.target.value)}
                  className="w-full px-3 py-2.5 border border-border bg-muted/50 dark:bg-card text-xs font-bold text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
                >
                  <option value="erreur_materielle">Erreur matérielle de sommation des points sur l'épreuve</option>
                  <option value="oubli_cc">Omission ou erreur de report de la note de Contrôle Continu (CC)</option>
                  <option value="non_report">Omission d'évaluation d'une copie double ou intercalaire</option>
                  <option value="autre">Discordance entre la note affichée et le barème de l'épreuve</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-foreground">Détails & Arguments Précis</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Précisez la question ou la copie concernée (ex : Exercice 3 non comptabilisé sur 4 points)..."
                  value={appealReasonDetails}
                  onChange={(e) => setAppealReasonDetails(e.target.value)}
                  className="w-full p-3 border border-border bg-muted/50 dark:bg-card text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAppealModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-muted-foreground dark:text-foreground hover:bg-muted dark:hover:bg-slate-800 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submittingAppeal}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1a3673] hover:bg-[#082663] text-white shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" /> {submittingAppeal ? 'Transmission...' : 'Soumettre le Recours'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
