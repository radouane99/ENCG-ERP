import React,{ useState,useMemo } from 'react';
import {
Calendar,
Clock,
CheckCircle2,
XCircle,
AlertTriangle,
AlertCircle,
FileText,
UploadCloud,
Search,
X,
ShieldCheck,
ShieldAlert,
Info,
Building2,
User,
Sparkles,
ExternalLink
} from 'lucide-react';
import { useStudentAbsences,useJustifyAbsence } from '../../api/absencesApi';
import { offlineJustificatifStore } from '@shared/lib/offlineJustificatifStore';
import { cn } from '@shared/lib/utils';
import { toast } from 'sonner';
import i18n from '@app/i18n';
import { Trans, useTranslation } from 'react-i18next';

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

function formatSessionDate(dateStr?: string | null): string {
  if (!dateStr) return i18n.t('student_absence.missing_date');
  try {
    const cleanDate = dateStr.split('T')[0];
    const parts = cleanDate.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString(i18n.resolvedLanguage || 'fr', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    const fallbackDate = new Date(dateStr);
    return isNaN(fallbackDate.getTime())
      ? i18n.t('student_absence.missing_date')
      : fallbackDate.toLocaleDateString(i18n.resolvedLanguage || 'fr', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
  } catch {
    return i18n.t('student_absence.missing_date');
  }
}

function formatTime(timeStr?: string | null): string {
  if (!timeStr) return '';
  return timeStr.substring(0, 5);
}

function getSession(record: any) {
  return record.attendanceSession || record.attendance_session || record.session || {};
}

function getJustification(record: any) {
  return record.absenceJustification || record.absence_justification || null;
}

export default function StudentAbsencesPage() {
  useTranslation('common');
  const { data: rawAbsences, isLoading, refetch } = useStudentAbsences();
  const { mutate: justifyAbsence, isPending: isSubmittingJustification } = useJustifyAbsence();

  // Selected record for justification modal
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [reason, setReason] = useState('medical');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [regulationsModalOpen, setRegulationsModalOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'absent' | 'present' | 'late'>('all');
  const [justificationFilter, setJustificationFilter] = useState<'all' | 'unjustified' | 'pending' | 'justified'>('all');
  const [selectedModuleFilter, setSelectedModuleFilter] = useState('all');

  const absencesList: any[] = useMemo(() => {
    if (!rawAbsences) return [];
    if (Array.isArray(rawAbsences)) return rawAbsences;
    if (Array.isArray(rawAbsences.data)) return rawAbsences.data;
    if (Array.isArray(rawAbsences.absences)) return rawAbsences.absences;
    return [];
  }, [rawAbsences]);

  // Extract distinct modules for filter dropdown
  const modulesList = useMemo(() => {
    const set = new Map<string, string>();
    absencesList.forEach((record: any) => {
      const session = getSession(record);
      const modName = cleanMojibake(session.module?.name || session.module_name);
      const modId = String(session.module_id || session.module?.id || modName);
      if (modName && !set.has(modId)) {
        set.set(modId, modName);
      }
    });
    return Array.from(set.entries()).map(([id, name]) => ({ id, name }));
  }, [absencesList]);

  const studentMeta = rawAbsences?.student_meta || null;
  const backendStats = rawAbsences?.stats || null;

  // Statistics calculation directly from live backend database data
  const stats = useMemo(() => {
    const totalSessions = typeof backendStats?.total_sessions === 'number' ? backendStats.total_sessions : absencesList.length;
    const presentCount = typeof backendStats?.present_count === 'number' ? backendStats.present_count : absencesList.filter((a: any) => a.status === 'present').length;
    const lateCount = typeof backendStats?.late_count === 'number' ? backendStats.late_count : absencesList.filter((a: any) => a.status === 'late').length;
    const absentRecords = absencesList.filter((a: any) => a.status === 'absent');
    const absentCount = typeof backendStats?.absent_count === 'number' ? backendStats.absent_count : absentRecords.length;

    const justifiedCount = typeof backendStats?.justified_count === 'number' ? backendStats.justified_count : absentRecords.filter((a: any) => {
      const j = getJustification(a);
      return a.is_justified || (j && j.status === 'approved');
    }).length;

    const pendingCount = typeof backendStats?.pending_count === 'number' ? backendStats.pending_count : absentRecords.filter((a: any) => {
      const j = getJustification(a);
      return !a.is_justified && j && j.status === 'pending';
    }).length;

    const unjustifiedCount = typeof backendStats?.unjustified_count === 'number' ? backendStats.unjustified_count : Math.max(0, absentCount - justifiedCount - pendingCount);

    const attendanceRate = typeof backendStats?.attendance_rate === 'number'
      ? backendStats.attendance_rate
      : (totalSessions > 0 ? Number((((presentCount + (lateCount * 0.5)) / totalSessions) * 100).toFixed(1)) : 100.0);

    // Check modules with highest unjustified absence count
    const moduleAbsenceCount: Record<string, { name: string; count: number }> = {};
    absentRecords.forEach((a: any) => {
      const j = getJustification(a);
      const isUnjust = !a.is_justified && (!j || j.status !== 'approved');
      if (isUnjust) {
        const session = getSession(a);
        const name = cleanMojibake(session.module?.name || session.module_name || i18n.t('student_absence.module_fallback'));
        if (!moduleAbsenceCount[name]) moduleAbsenceCount[name] = { name, count: 0 };
        moduleAbsenceCount[name].count++;
      }
    });

    const maxAbsencesInSingleModule = Math.max(0, ...Object.values(moduleAbsenceCount).map(m => m.count));
    const highestRiskModule = Object.values(moduleAbsenceCount).find(m => m.count === maxAbsencesInSingleModule);

    return {
      totalSessions,
      presentCount,
      lateCount,
      absentCount,
      justifiedCount,
      pendingCount,
      unjustifiedCount,
      attendanceRate,
      maxAbsencesInSingleModule,
      highestRiskModule,
    };
  }, [absencesList, backendStats]);

  // Filtered rows
  const filteredRecords = useMemo(() => {
    return absencesList.filter((record: any) => {
      const session = getSession(record);
      const justif = getJustification(record);
      const moduleName = cleanMojibake(session.module?.name || session.module_name || '').toLowerCase();
      const profName = cleanMojibake(session.professor?.user?.name || session.professor?.name || '').toLowerCase();

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!moduleName.includes(q) && !profName.includes(q)) return false;
      }

      // Status filter
      if (statusFilter !== 'all' && record.status !== statusFilter) {
        return false;
      }

      // Module filter
      if (selectedModuleFilter !== 'all') {
        const modId = String(session.module_id || session.module?.id || '');
        const modName = cleanMojibake(session.module?.name || session.module_name || '');
        if (modId !== selectedModuleFilter && modName !== selectedModuleFilter) {
          return false;
        }
      }

      // Justification filter
      if (justificationFilter === 'justified') {
        const isJ = record.is_justified || (justif && justif.status === 'approved');
        if (!isJ) return false;
      } else if (justificationFilter === 'pending') {
        const isP = !record.is_justified && justif && justif.status === 'pending';
        if (!isP) return false;
      } else if (justificationFilter === 'unjustified') {
        const isU = record.status === 'absent' && !record.is_justified && (!justif || justif.status === 'rejected');
        if (!isU) return false;
      }

      return true;
    });
  }, [absencesList, searchQuery, statusFilter, selectedModuleFilter, justificationFilter]);

  const handleJustifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || !file) {
      toast.error(i18n.t('student_absence.missing_file'));
      return;
    }

    const formData = new FormData();
    formData.append('reason', reason);
    formData.append('description', description);
    formData.append('document', file);

    const attendanceId = selectedRecord.id;

    if (!navigator.onLine) {
      void offlineJustificatifStore.saveOffline({
        attendanceId,
        reason,
        description,
        fileName: file.name,
        file,
      });
      toast.info(i18n.t('student_absence.offline'));
      setSelectedRecord(null);
      setFile(null);
      setDescription('');
      return;
    }

    const toastId = toast.loading(i18n.t('student_absence.sending'));

    justifyAbsence(
      { attendanceId, formData },
      {
        onSuccess: () => {
          toast.success(i18n.t('student_absence.sent'), { id: toastId });
          setSelectedRecord(null);
          setFile(null);
          setDescription('');
          refetch();
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.message || i18n.t('student_absence.submit_error');
          toast.error(msg, { id: toastId });
        }
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-[60vh] items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-[#1a3673]/20 border-t-[#1a3673] rounded-full animate-spin" />
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{i18n.t('student_absence.loading')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 font-sans animate-in fade-in duration-500 text-foreground max-w-7xl mx-auto pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[#1a3673] dark:text-white flex items-center gap-2.5 erp-page-title">
              <Calendar className="w-7 h-7 text-primary" /> {i18n.t('student_absence.title')}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {i18n.t('student_absence.header_help')}
          </p>
        </div>

        {/* Regulations button */}
        <button
          onClick={() => setRegulationsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl border border-border bg-card shadow-xs hover:bg-muted/50 dark:hover:bg-slate-800/60 text-xs font-bold text-slate-700 dark:text-foreground transition-all cursor-pointer self-start md:self-auto"
        >
          <Info className="w-4 h-4 text-primary" />
          <span>{i18n.t('student_absence.regulations')}</span>
        </button>
      </div>

      {/* ── Executive Hero Banner (Royal Navy #1a3673) ── */}
      <div className="bg-gradient-to-br from-[#1a3673] via-[#082663] to-[#04122d] rounded-2xl p-6 sm:p-9 text-white shadow-sm border border-white/10 relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-8">

        <div className="relative z-10 space-y-4 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 backdrop-blur-md text-amber-300 border border-white/10 flex items-center gap-1.5 shadow-xs">
              <Sparkles className="w-3 h-3 text-amber-400" /> {i18n.t('student_absence.badge')}
            </span>
            {studentMeta?.academic_year && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {i18n.t('student_absence.year', { year: studentMeta.academic_year })}
              </span>
            )}
            {studentMeta?.filiere && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/10 text-white border border-white/15">
                {studentMeta.filiere}{studentMeta.group ? ` • ${studentMeta.group}` : ''}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1">
              <Clock className="w-3 h-3" /> {i18n.t('student_absence.deadline')}
            </span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {i18n.t('student_absence.register')}
            </h2>
            <p className="text-xs sm:text-sm text-blue-200 font-medium leading-relaxed mt-1.5">
              {i18n.t('student_absence.hero_help')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              onClick={() => {
                const firstAbsent = absencesList.find((a: any) => a.status === 'absent' && !a.is_justified && (!getJustification(a) || getJustification(a)?.status === 'rejected'));
                if (firstAbsent) {
                  setSelectedRecord(firstAbsent);
                } else {
                  toast.info(i18n.t('student_absence.nothing'));
                }
              }}
              className="bg-amber-400 hover:bg-amber-300 text-[#1a3673] px-4 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <UploadCloud className="w-4 h-4 text-[#1a3673]" /> {i18n.t('student_absence.deposit')}
            </button>
            <button
              onClick={() => setRegulationsModalOpen(true)}
              className="bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md flex items-center gap-2 border border-white/20 backdrop-blur-md transition-all cursor-pointer"
            >
              <FileText className="w-4 h-4 text-blue-300" /> {i18n.t('student_absence.charter_button')}
            </button>
          </div>
        </div>

        {/* Hero Right Widget: Attendance Gauge */}
        <div className="relative z-10 bg-white/10 backdrop-blur-xl p-6 sm:p-7 rounded-2xl border border-white/20 text-center sm:text-right shrink-0 min-w-[280px]">
          <div className="flex items-center justify-between sm:justify-end gap-2 mb-1">
            <span className="text-[10px] font-bold text-amber-300 uppercase tracking-widest">
              {i18n.t('student_absence.global_rate')}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-white/10 text-white border border-white/10">
              {i18n.t('student_absence.attendance_label')}
            </span>
          </div>

          <div className="flex items-baseline justify-center sm:justify-end gap-1.5 my-1">
            <span className="text-5xl sm:text-6xl font-bold text-white tracking-tight">
              {stats.attendanceRate}
            </span>
            <span className="text-xl font-bold text-blue-200">%</span>
          </div>

          <div className={cn(
            "mt-3 inline-flex items-center gap-2 text-xs font-bold px-3.5 py-1.5 rounded-full border shadow-sm",
            stats.attendanceRate >= 85
              ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
              : stats.attendanceRate >= 70
                ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                : "bg-rose-500/20 border-rose-400/40 text-rose-300"
          )}>
            {stats.attendanceRate >= 85 ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <ShieldAlert className="w-4 h-4" />
            )}
            <span>
              {stats.attendanceRate >= 85
                ? i18n.t('student_absence.regular')
                : stats.attendanceRate >= 70
                  ? i18n.t('student_absence.vigilance')
                  : i18n.t('student_absence.critical')}
            </span>
          </div>

          <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-blue-200">
            <span>{i18n.t('student_absence.balance')}</span>
            <span className="font-bold text-white">{i18n.t('student_absence.balance_counts', { present: stats.presentCount, absent: stats.absentCount })}</span>
          </div>
        </div>
      </div>

      {/* ── 4 Executive KPI Metric Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Taux d'Assiduité */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">{i18n.t('student_absence.attendance')}</span>
            <div className="w-8 h-8 rounded-xl bg-primary/5 dark:bg-blue-950/50 text-primary flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-[#1a3673] dark:text-white">
              {stats.attendanceRate}%
            </span>
            <span className="text-xs font-bold text-slate-400">{i18n.t('student_absence.global')}</span>
          </div>
          <div className="space-y-1 pt-1 border-t border-border">
            <div className="w-full bg-muted dark:bg-card rounded-full h-1.5 overflow-hidden">
              <div 
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  stats.attendanceRate >= 85 ? "bg-emerald-500" : stats.attendanceRate >= 70 ? "bg-amber-500" : "bg-rose-500"
                )}
                style={{ width: `${Math.min(100, stats.attendanceRate)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 font-bold">
              <span>{i18n.t('student_absence.regularity')}</span>
              <span>{stats.presentCount}/{stats.totalSessions} séances</span>
            </div>
          </div>
        </div>

        {/* Card 2: Total Séances Enregistrées */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">{i18n.t('student_absence.sessions')}</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.totalSessions}
            </span>
            <span className="text-xs font-bold text-slate-400">{i18n.t('student_absence.recorded')}</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-border">
            <span className="text-muted-foreground font-bold">{i18n.t('student_absence.late_total')}</span>
            <span className={cn("font-bold px-2 py-0.5 rounded-full text-[10px]", stats.lateCount > 0 ? "bg-amber-100 text-amber-800" : "bg-muted text-muted-foreground")}>
              {i18n.t('student_absence.late_count', { count: stats.lateCount })}
            </span>
          </div>
        </div>

        {/* Card 3: Absences & Justificatifs */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">{i18n.t('student_absence.justifications')}</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold text-foreground dark:text-white">
              {stats.absentCount}
            </span>
            <span className="text-xs font-bold text-slate-400">{i18n.t('student_absence.absences')}</span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-border">
            <span className="font-bold text-emerald-600">{i18n.t('student_absence.justified_count', { count: stats.justifiedCount })}</span>
            <span className="text-slate-300">•</span>
            <span className="font-bold text-amber-600">{i18n.t('student_absence.pending_count', { count: stats.pendingCount })}</span>
            <span className="text-slate-300">•</span>
            <span className="font-bold text-rose-600">{i18n.t('student_absence.unjustified_count', { count: stats.unjustifiedCount })}</span>
          </div>
        </div>

        {/* Card 4: Alerte Pédagogique (Règle des 3 absences) */}
        <div className="bg-card rounded-2xl p-5 border border-slate-200/80 dark:border-border shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">{i18n.t('student_absence.three')}</span>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center",
              stats.maxAbsencesInSingleModule >= 3 
                ? "bg-rose-50 text-rose-600"
                : stats.maxAbsencesInSingleModule === 2
                  ? "bg-amber-50 text-amber-600"
                  : "bg-emerald-50 text-emerald-600"
            )}>
              {stats.maxAbsencesInSingleModule >= 3 ? (
                <AlertCircle className="w-4 h-4" />
              ) : stats.maxAbsencesInSingleModule === 2 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </div>
          </div>
          <div>
            <span className={cn(
              "text-base font-bold block tracking-tight",
              stats.maxAbsencesInSingleModule >= 3 
                ? "text-rose-600"
                : stats.maxAbsencesInSingleModule === 2
                  ? "text-amber-600"
                  : "text-emerald-600"
            )}>
              {stats.maxAbsencesInSingleModule >= 3
                ? i18n.t('student_absence.excluded')
                : stats.maxAbsencesInSingleModule === 2
                  ? i18n.t('student_absence.warning')
                  : i18n.t('student_absence.compliant')}
            </span>
            <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
              {stats.highestRiskModule
                ? i18n.t('student_absence.risk', { count: stats.highestRiskModule.count, module: stats.highestRiskModule.name })
                : i18n.t('student_absence.no_risk')}
            </p>
          </div>
          <div className="pt-1 border-t border-border text-[10px] font-bold text-slate-400">
            {i18n.t('student_absence.article')}
          </div>
        </div>
      </div>

      {/* ── Main Absences & Sessions Container ── */}
      <div className="bg-card rounded-2xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-border space-y-6">
        {/* Controls: Title + Search & Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-border">
          <div>
            <h2 className="text-lg font-bold text-[#1a3673] dark:text-white flex items-center gap-2.5">
              <Calendar className="w-5 h-5 text-primary" /> {i18n.t('student_absence.history')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {i18n.t('student_absence.history_help')}
            </p>
          </div>

          {/* Search + Select Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={i18n.t('student_absence.search')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs font-bold border border-border bg-muted/50 dark:bg-card text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-muted-foreground">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Module Filter */}
            {modulesList.length > 0 && (
              <select
                value={selectedModuleFilter}
                onChange={(e) => setSelectedModuleFilter(e.target.value)}
                className="px-3 py-2 text-xs font-bold border border-border bg-muted/50 dark:bg-card text-slate-700 dark:text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
              >
                <option value="all">{i18n.t('student_absence.modules', { count: modulesList.length })}</option>
                {modulesList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}

            {/* Justification Filter */}
            <select
              value={justificationFilter}
              onChange={(e: any) => setJustificationFilter(e.target.value)}
              className="px-3 py-2 text-xs font-bold border border-border bg-muted/50 dark:bg-card text-slate-700 dark:text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
            >
              <option value="all">{i18n.t('student_absence.all')}</option>
              <option value="unjustified">{i18n.t('student_absence.unjustified')}</option>
              <option value="pending">{i18n.t('student_absence.pending')}</option>
              <option value="justified">{i18n.t('student_absence.accepted')}</option>
            </select>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">{i18n.t('student_absence.state')}</span>
          <button
            onClick={() => setStatusFilter('all')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
              statusFilter === 'all'
                ? "bg-[#1a3673] text-white shadow-sm"
                : "bg-muted dark:bg-card text-muted-foreground hover:bg-slate-200"
            )}
          >
            {i18n.t('student_absence.all_sessions', { count: absencesList.length })}
          </button>
          <button
            onClick={() => setStatusFilter('absent')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              statusFilter === 'absent'
                ? "bg-rose-600 text-white shadow-sm"
                : "bg-rose-50 text-rose-700 hover:bg-rose-100"
            )}
          >
            <XCircle className="w-3.5 h-3.5" /> {i18n.t('student_absence.absent_sessions', { count: stats.absentCount })}
          </button>
          <button
            onClick={() => setStatusFilter('present')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              statusFilter === 'present'
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> {i18n.t('student_absence.present_sessions', { count: stats.presentCount })}
          </button>
          <button
            onClick={() => setStatusFilter('late')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              statusFilter === 'late'
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-amber-50 text-amber-700 hover:bg-amber-100"
            )}
          >
            <Clock className="w-3.5 h-3.5" /> {i18n.t('student_absence.late_sessions', { count: stats.lateCount })}
          </button>
        </div>

        {/* ── Mobile Absence Cards (< lg) ── */}
        <div className="lg:hidden space-y-3">
          {filteredRecords.length > 0 ? (
            filteredRecords.map((record: any, idx: number) => {
              const session = getSession(record);
              const justif = getJustification(record);
              const moduleName = cleanMojibake(session.module?.name || session.module_name || i18n.t('student_absence.module_fallback'));
              const room = session.room_name || session.room || null;
              const dateFormatted = formatSessionDate(session.session_date);
              const timeSchedule = session.start_time ? `${formatTime(session.start_time)} - ${formatTime(session.end_time || '')}` : '';
              const isAbsent = record.status === 'absent';
              const isPresent = record.status === 'present';
              const isLate = record.status === 'late';
              const isJustifiedApproved = record.is_justified || (justif && justif.status === 'approved');
              const isJustifiedPending = !record.is_justified && justif && justif.status === 'pending';
              const isJustifiedRejected = !record.is_justified && justif && justif.status === 'rejected';

              return (
                <div key={record.id || idx} className="rounded-2xl border border-border bg-muted/20 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-foreground leading-snug">{moduleName}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{dateFormatted}</span>
                        {timeSchedule && <span className="font-mono">{timeSchedule}</span>}
                        {room && <span className="text-primary font-semibold">{room}</span>}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {isPresent && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> {i18n.t('student_absence.present')}
                        </span>
                      )}
                      {isAbsent && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800">
                          <XCircle className="w-3 h-3" /> {i18n.t('student_absence.absent')}
                        </span>
                      )}
                      {isLate && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-200 dark:border-amber-800">
                          <Clock className="w-3 h-3" /> {i18n.t('student_absence.late')}
                        </span>
                      )}
                    </div>
                  </div>

                  {isAbsent && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                      <div>
                        {isJustifiedApproved ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3" /> {i18n.t('student_absence.approved')}
                          </span>
                        ) : isJustifiedPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3" /> {i18n.t('student_absence.being_reviewed')}
                          </span>
                        ) : isJustifiedRejected ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <AlertCircle className="w-3 h-3" /> {i18n.t('student_absence.rejected')}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-muted-foreground">{i18n.t('student_absence.no_proof')}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!isJustifiedApproved && !isJustifiedPending && (
                          <button
                            onClick={() => setSelectedRecord(record)}
                            className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground font-bold text-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                          >
                            <UploadCloud className="w-3.5 h-3.5" /> {i18n.t('student_absence.justify')}
                          </button>
                        )}
                        {justif?.media && justif.media.length > 0 && (
                          <a
                            href={justif.media[0].original_url || justif.media[0].url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-muted text-foreground font-bold text-xs flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> {i18n.t('student_absence.attachment')}
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="py-10 text-center text-muted-foreground text-xs border border-dashed border-border rounded-2xl">
              {absencesList.length === 0 ? i18n.t('student_absence.empty') : i18n.t('student_absence.filtered_empty')}
            </div>
          )}
        </div>

        {/* ── Desktop Records Table (lg+) ── */}
        <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-bold uppercase text-muted-foreground tracking-wider border-b border-slate-200/80 dark:border-border">
                <th className="py-3.5 pl-4 pr-3">{i18n.t('student_absence.module')}</th>
                <th className="py-3.5 px-3">{i18n.t('student_absence.date')}</th>
                <th className="py-3.5 px-3 text-center">{i18n.t('student_absence.status')}</th>
                <th className="py-3.5 px-3 text-center">{i18n.t('student_absence.proof')}</th>
                <th className="py-3.5 pr-4 pl-3 text-right">{i18n.t('student_absence.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length > 0 ? (
                filteredRecords.map((record: any, idx: number) => {
                  const session = getSession(record);
                  const justif = getJustification(record);
                  const moduleName = cleanMojibake(session.module?.name || session.module_name || i18n.t('student_absence.module_fallback'));
                  const moduleCode = session.module?.code || session.module_code || null;
                  const room = session.room_name || session.room || null;
                  const sessionType = (
                    session.session_type === 'cm' ? i18n.t('student_absence.lecture') :
                    session.session_type === 'td' ? i18n.t('student_absence.tutorial') :
                    session.session_type === 'tp' ? i18n.t('student_absence.practical') :
                    session.session_type_label || session.session_type || i18n.t('student_absence.session_fallback')
                  );
                  const dateFormatted = formatSessionDate(session.session_date);
                  const timeSchedule = session.start_time ? `${formatTime(session.start_time)} - ${formatTime(session.end_time || '')}` : '';

                  const isAbsent = record.status === 'absent';
                  const isPresent = record.status === 'present';
                  const isLate = record.status === 'late';

                  const isJustifiedApproved = record.is_justified || (justif && justif.status === 'approved');
                  const isJustifiedPending = !record.is_justified && justif && justif.status === 'pending';
                  const isJustifiedRejected = !record.is_justified && justif && justif.status === 'rejected';

                  return (
                    <tr key={record.id || idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group">
                      {/* Module & Session info */}
                      <td className="py-3.5 pl-4 pr-3">
                        <div className="font-bold text-foreground dark:text-white text-sm">
                          {moduleName}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          {moduleCode && (
                            <span className="text-[10px] font-mono font-bold text-muted-foreground bg-muted dark:bg-card px-2 py-0.5 rounded-md">
                              {moduleCode}
                            </span>
                          )}
                          {room && (
                            <span className="text-[10px] font-bold text-primary dark:text-blue-300 bg-primary/5 dark:bg-blue-950 px-2 py-0.5 rounded-md flex items-center gap-1">
                              <Building2 className="w-3 h-3" /> {room}
                            </span>
                          )}
                          {sessionType && (
                            <span className="text-[10px] font-bold text-muted-foreground bg-muted dark:bg-card px-2 py-0.5 rounded-md">
                              {sessionType}
                            </span>
                          )}
                          {session.professor?.user?.name && (
                            <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                              <User className="w-3 h-3" /> Pr. {session.professor.user.name}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-foreground">
                          {dateFormatted}
                        </div>
                        {timeSchedule && (
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {timeSchedule}
                          </div>
                        )}
                      </td>

                      {/* Attendance Status Badge */}
                      <td className="py-3.5 px-3 text-center">
                        <div className="flex justify-center">
                          {isPresent && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200 dark:border-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {i18n.t('student_absence.present')}
                            </span>
                          )}
                          {isAbsent && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800">
                              <XCircle className="w-3.5 h-3.5" /> {i18n.t('student_absence.absent')}
                            </span>
                          )}
                          {isLate && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-200 dark:border-amber-800">
                              <Clock className="w-3.5 h-3.5" /> {i18n.t('student_absence.late')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Justification Status */}
                      <td className="py-3.5 px-3 text-center">
                        <div className="flex flex-col items-center justify-center gap-1">
                          {isJustifiedApproved ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <ShieldCheck className="w-3 h-3 text-emerald-600" /> {i18n.t('student_absence.approved')}
                            </span>
                          ) : isJustifiedPending ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="w-3 h-3 text-amber-600" /> {i18n.t('student_absence.being_reviewed')}
                            </span>
                          ) : isJustifiedRejected ? (
                            <div className="flex flex-col items-center">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                <AlertCircle className="w-3 h-3 text-rose-600" /> {i18n.t('student_absence.rejected')}
                              </span>
                              {justif?.rejection_reason && (
                                <span className="text-[10px] text-rose-500 font-medium max-w-[180px] truncate" title={justif.rejection_reason}>
                                  {i18n.t('student_absence.rejection_reason', { reason: justif.rejection_reason })}
                                </span>
                              )}
                            </div>
                          ) : isAbsent ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-slate-400 bg-muted dark:bg-card">
                              {i18n.t('student_absence.no_proof')}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-medium">—</span>
                          )}
                        </div>
                      </td>

                      {/* Action Button */}
                      <td className="py-3.5 pr-4 pl-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isAbsent && !isJustifiedApproved && !isJustifiedPending && (
                            <button
                              onClick={() => setSelectedRecord(record)}
                              className="px-3.5 py-1.5 rounded-xl bg-primary/5 dark:bg-blue-950/60 hover:bg-primary/10 text-primary dark:text-blue-300 font-bold text-xs border border-primary/20 dark:border-primary transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
                            >
                              <UploadCloud className="w-3.5 h-3.5" /> {i18n.t('student_absence.justify')}
                            </button>
                          )}

                          {justif?.media && justif.media.length > 0 && (
                            <a
                              href={justif.media[0].original_url || justif.media[0].url}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-xl bg-muted dark:bg-card hover:bg-slate-200 text-slate-700 dark:text-foreground font-bold text-xs transition-all flex items-center gap-1 cursor-pointer"
                              title={i18n.t('student_absence.view_file')}
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> {i18n.t('student_absence.attachment')}
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 space-y-2">
                    <Calendar className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700" />
                    <p className="text-sm font-bold text-slate-700 dark:text-foreground">
                      {absencesList.length === 0
                        ? i18n.t('student_absence.empty')
                        : i18n.t('student_absence.filtered_empty')}
                    </p>
                    <p className="text-xs text-slate-400">
                      {absencesList.length === 0
                        ? i18n.t('student_absence.empty_help')
                        : i18n.t('student_absence.filtered_help')}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Justification Submission Modal (Guichet 48h) ── */}
      {selectedRecord && (() => {
        const session = getSession(selectedRecord);
        const moduleName = cleanMojibake(session.module?.name || session.module_name || i18n.t('student_absence.module_fallback'));
        const sessionDate = formatSessionDate(session.session_date);
        const sessionTime = session.start_time ? `${formatTime(session.start_time)} - ${formatTime(session.end_time || '')}` : '';

        return (
          <div role="dialog" aria-modal="true" aria-labelledby="absence-proof-title" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-card rounded-2xl p-6 sm:p-8 max-w-lg max-h-[90dvh] overflow-y-auto w-full shadow-sm border border-border space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2 text-primary">
                  <UploadCloud className="w-5 h-5" />
                  <h3 id="absence-proof-title" className="text-base font-bold text-foreground dark:text-white">{i18n.t('student_absence.submit')}</h3>
                </div>
                <button 
                  onClick={() => setSelectedRecord(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-muted-foreground cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Session Recap */}
              <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/40 border border-primary/20 dark:border-primary text-xs space-y-1">
                <span className="text-[10px] font-bold uppercase text-primary dark:text-blue-300 tracking-wider">{i18n.t('student_absence.session')}</span>
                <p className="font-bold text-sm text-foreground dark:text-white">{moduleName}</p>
                <div className="text-muted-foreground flex items-center gap-2 font-medium">
                  <span>{sessionDate}</span>
                  {sessionTime && <span>• {sessionTime}</span>}
                  <span>• {session.room_name || session.room || 'Salle de cours'}</span>
                </div>
              </div>

              {/* 48h Alert Notice */}
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-600" /> {i18n.t('student_absence.regulatory_deadline')}
                </p>
                <p className="text-[11px] leading-relaxed text-muted-foreground dark:text-foreground">
                  {i18n.t('student_absence.proof_help')}
                </p>
              </div>

              <form onSubmit={handleJustifySubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-foreground">{i18n.t('student_absence.reason')}</label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full px-3 py-2.5 border border-border bg-muted/50 dark:bg-card text-xs font-bold text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
                  >
                    <option value="medical">{i18n.t('student_absence.medical')}</option>
                    <option value="family">{i18n.t('student_absence.family')}</option>
                    <option value="official">{i18n.t('student_absence.official')}</option>
                    <option value="sports">{i18n.t('student_absence.sports')}</option>
                    <option value="other">{i18n.t('student_absence.other')}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-foreground">{i18n.t('student_absence.description')}</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    placeholder={i18n.t('student_absence.description_hint')}
                    className="w-full px-3 py-2.5 border border-border bg-muted/50 dark:bg-card text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
                  />
                </div>

                {/* File Upload Zone */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-foreground">{i18n.t('student_absence.file')}</label>
                  <div className="relative border-2 border-dashed border-border rounded-2xl p-4 text-center hover:bg-muted/50 dark:hover:bg-slate-800/50 transition-colors">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      required
                    />
                    <div className="flex flex-col items-center justify-center gap-1.5 pointer-events-none">
                      <UploadCloud className="w-7 h-7 text-primary" />
                      {file ? (
                        <div>
                          <p className="text-xs font-bold text-foreground dark:text-white">{file.name}</p>
                          <p className="text-[10px] text-slate-400">{(file.size / 1024).toFixed(0)} Ko • Cliquez pour remplacer</p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs font-bold text-slate-700 dark:text-foreground">{i18n.t('student_absence.drop')}</p>
                          <p className="text-[10px] text-slate-400">{i18n.t('student_absence.formats')}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setSelectedRecord(null)}
                    className="px-4 py-2.5 rounded-xl border border-border text-xs font-bold text-muted-foreground dark:text-foreground hover:bg-muted/50 cursor-pointer"
                  >
                    {i18n.t('student_absence.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={!file || isSubmittingJustification}
                    className="px-5 py-2.5 rounded-xl bg-[#1a3673] hover:bg-[#082663] text-white text-xs font-bold shadow-md flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                  >
                    {isSubmittingJustification ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        {i18n.t('student_absence.transmitting')}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        {i18n.t('student_absence.submit_button')}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ── Regulations & Attendance Charter Modal ── */}
      {regulationsModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="absence-charter-title" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-card rounded-2xl p-6 sm:p-8 max-w-xl max-h-[90dvh] overflow-y-auto w-full shadow-sm border border-border space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2 text-[#1a3673] dark:text-white">
                <FileText className="w-5 h-5 text-primary" />
                <h3 id="absence-charter-title" className="text-base font-bold">{i18n.t('student_absence.charter')}</h3>
              </div>
              <button 
                onClick={() => setRegulationsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-muted-foreground cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-muted-foreground dark:text-foreground">
              <div className="p-4 rounded-2xl bg-muted/50 dark:bg-slate-800/50 border border-border space-y-1.5">
                <h4 className="font-bold text-foreground dark:text-white flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-500" /> {i18n.t('student_absence.exclusion_article')}
                </h4>
                <p>
                  <Trans i18nKey="student_absence.exclusion_rule" components={{ strong: <strong /> }} />
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-muted/50 dark:bg-slate-800/50 border border-border space-y-1.5">
                <h4 className="font-bold text-foreground dark:text-white flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-500" /> {i18n.t('student_absence.deadline_article')}
                </h4>
                <p>
                  <Trans i18nKey="student_absence.deadline_rule" components={{ strong: <strong /> }} />
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-muted/50 dark:bg-slate-800/50 border border-border space-y-1.5">
                <h4 className="font-bold text-foreground dark:text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> {i18n.t('student_absence.fraud_heading')}
                </h4>
                <p>
                  {i18n.t('student_absence.fraud_help')}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setRegulationsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-[#1a3673] text-white font-bold text-xs cursor-pointer shadow-md hover:bg-[#082663]"
              >
                {i18n.t('student_absence.read_charter')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
