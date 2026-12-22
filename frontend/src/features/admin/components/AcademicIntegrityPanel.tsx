import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import {
  ShieldAlert,
  ChevronDown,
  Check,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  UserCheck,
  Search,
  Sparkles,
  RefreshCw,
  Calendar,
  BookOpen,
  X,
  Info,
} from 'lucide-react';
import { cn, cleanUtf8Text } from '@shared/lib/utils';

const REASON_META: Record<string, { label: string; placeholder: string; isDate?: boolean; badge: string }> = {
  birth_date: {
    label: 'Date de naissance manquante ou invalide',
    placeholder: 'AAAA-MM-JJ',
    isDate: true,
    badge: 'État civil',
  },
  invalid_legacy_birth_date: {
    label: 'Date de naissance historique à vérifier',
    placeholder: 'AAAA-MM-JJ',
    isDate: true,
    badge: 'État civil',
  },
  cin: {
    label: "Carte d'Identité Nationale (CNIE)",
    placeholder: 'Ex: CD654321',
    badge: 'Identité',
  },
  duplicate_legacy_cin: {
    label: 'Doublon CNIE historique à corriger',
    placeholder: 'Saisir la CNIE officielle vérifiée',
    badge: 'Doublon CNIE',
  },
  address: {
    label: 'Adresse postale officielle',
    placeholder: 'Adresse complète vérifiée',
    badge: 'Coordonnées',
  },
  city: {
    label: 'Ville de résidence',
    placeholder: 'Ex: Fès',
    badge: 'Coordonnées',
  },
};

function getReasonMeta(rawReason: string) {
  const cleaned = String(rawReason || '').replace('identity_conflict_', '');
  return (
    REASON_META[cleaned] ?? {
      label: cleaned.replace(/_/g, ' '),
      placeholder: 'Valeur vérifiée sur pièces',
      isDate: cleaned.endsWith('birth_date'),
      badge: 'Identité',
    }
  );
}

function inferYearIdFromDate(dateStr: string | null | undefined, years: any[]): string {
  if (!dateStr || !years?.length) return '';
  const match = String(dateStr).match(/^(\d{4})-(\d{2})/);
  if (!match) return '';
  const y = Number(match[1]);
  const m = Number(match[2]);
  // Moroccan academic year: Sept (9) -> Aug (8)
  const academicStart = m >= 9 ? y : y - 1;
  const found = years.find(
    (yr: any) =>
      Number(yr.start_year) === academicStart ||
      String(yr.label || '').startsWith(String(academicStart))
  );
  return found ? String(found.id) : '';
}

function inferDefaultWeight(type: string | null | undefined, currentWeight: any): string {
  if (currentWeight !== null && currentWeight !== undefined && currentWeight !== '') {
    return String(currentWeight);
  }
  const t = String(type || '').toLowerCase();
  if (t === 'cc1' || t === 'cc2') return '25';
  if (t.includes('cc') || t.includes('contrôle') || t.includes('tp') || t.includes('td')) return '40';
  if (t.includes('rattrap')) return '50';
  return '60';
}

export function AcademicIntegrityPanel() {
  const [expanded, setExpanded] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'assessments' | 'students'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [batchYearId, setBatchYearId] = useState('');
  const [batchWeight, setBatchWeight] = useState('');
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const queryClient = useQueryClient();

  const { data, isError } = useQuery({
    queryKey: ['academic-integrity', page],
    queryFn: () => api.get('/admin/academic-integrity', { params: { page } }).then((r) => r.data),
    retry: false,
  });

  const years = useMemo(() => (Array.isArray(data?.years) ? data.years : []), [data?.years]);
  const allAssessments = useMemo(
    () => (Array.isArray(data?.assessments) ? data.assessments : []),
    [data?.assessments]
  );
  const allStudentIssues = useMemo(
    () => (data?.data?.data || []).filter((issue: any) => issue.entity === 'students'),
    [data?.data?.data]
  );

  const q = search.trim().toLowerCase();

  const filteredAssessments = useMemo(() => {
    if (activeFilter === 'students') return [];
    if (!q) return allAssessments;
    return allAssessments.filter((a: any) => {
      const hay = `${a.id} ${a.module_id} ${a.module_code || ''} ${a.module_name || ''} ${a.type || ''} ${a.date || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allAssessments, activeFilter, q]);

  const filteredStudentIssues = useMemo(() => {
    if (activeFilter === 'assessments') return [];
    if (!q) return allStudentIssues;
    return allStudentIssues.filter((issue: any) => {
      const hay = `${issue.entity_id} ${issue.student_name || ''} ${issue.student_cne || ''} ${issue.reason || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allStudentIssues, activeFilter, q]);

  if (isError || !data?.count) return null;

  const handleBatchReconcileAssessments = async () => {
    if (filteredAssessments.length === 0) return;
    const targets = filteredAssessments.slice(0, 50);
    if (
      !confirm(
        `Réconcilier automatiquement ${targets.length} évaluation(s) en utilisant ${
          batchYearId ? "l'année sélectionnée" : "l'année déduite de chaque date"
        } ?`
      )
    ) {
      return;
    }

    setBatchProgress({ done: 0, total: targets.length });
    let okCount = 0;
    let skipCount = 0;

    for (let i = 0; i < targets.length; i++) {
      const a = targets[i];
      const resolvedYear = batchYearId || inferYearIdFromDate(a.date, years);
      const resolvedWeight = batchWeight || inferDefaultWeight(a.type, a.weight);
      if (!resolvedYear) {
        skipCount++;
        setBatchProgress({ done: i + 1, total: targets.length });
        continue;
      }
      try {
        await api.patch(`/admin/academic-integrity/assessments/${a.id}`, {
          academic_year_id: Number(resolvedYear),
          type: a.type || 'Exam',
          weight: Number(resolvedWeight),
        });
        okCount++;
      } catch {
        skipCount++;
      }
      setBatchProgress({ done: i + 1, total: targets.length });
    }

    setBatchProgress(null);
    await queryClient.invalidateQueries({ queryKey: ['academic-integrity'] });
    if (okCount > 0 && skipCount === 0) {
      toast.success(`${okCount} évaluation(s) réconciliée(s) avec succès.`);
    } else if (okCount > 0) {
      toast.warning(`${okCount} réconciliée(s), ${skipCount} ignorée(s) (année déjà signée ou doublon).`);
    } else {
      toast.error('Aucune évaluation réconciliée. Sélectionnez une année cible ou vérifiez les conflits.');
    }
  };

  return (
    <section className="rounded-2xl border border-amber-300/80 dark:border-amber-800/70 bg-card shadow-xs overflow-hidden">
      {/* Header Bar */}
      <div className="p-4 sm:px-5 sm:py-4 bg-gradient-to-r from-amber-50/90 via-amber-50/40 to-transparent dark:from-amber-950/30 dark:via-amber-950/10 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex items-center gap-3.5 text-left cursor-pointer group min-w-0"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800 shrink-0 group-hover:scale-105 transition-transform">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm sm:text-base font-extrabold text-foreground dark:text-white tracking-tight">
                Contrôles de données à réviser
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-black bg-amber-500 text-white shadow-2xs">
                {data.count}
              </span>
              {allAssessments.length > 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-[#1a3673] dark:text-blue-300 border border-blue-200/70 dark:border-blue-800">
                  <FileCheck2 className="w-3 h-3" /> {allAssessments.length} évaluations
                </span>
              )}
              {allStudentIssues.length > 0 && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/70 dark:border-purple-800">
                  <UserCheck className="w-3 h-3" /> {allStudentIssues.length} dossiers étudiants
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">
              Vérifiez les pièces officielles et l’année académique avant de réactiver une modalité ou corriger une identité.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300/80 dark:border-amber-800 bg-white dark:bg-slate-800 text-xs font-bold text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer shrink-0 shadow-2xs"
        >
          <span>{expanded ? 'Masquer les contrôles' : 'Ouvrir le centre de révision'}</span>
          <ChevronDown className={cn('w-4 h-4 transition-transform duration-200', expanded && 'rotate-180')} />
        </button>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4 border-t border-amber-200/70 dark:border-amber-900/40">
          {/* Filter Tabs + Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                  activeFilter === 'all'
                    ? 'bg-[#1a3673] text-white shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Tous ({allAssessments.length + allStudentIssues.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('assessments')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                  activeFilter === 'assessments'
                    ? 'bg-[#1a3673] text-white shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Évaluations ({allAssessments.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('students')}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                  activeFilter === 'students'
                    ? 'bg-[#1a3673] text-white shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Dossiers Étudiants ({allStudentIssues.length})</span>
              </button>
            </div>

            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Filtrer par module, étudiant, CNE ou date..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-border rounded-xl text-xs font-medium text-foreground outline-none focus:border-primary"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-foreground cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Batch Reconcile Bar for Assessments */}
          {filteredAssessments.length > 1 && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1a3673] dark:text-blue-300">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Action groupée ({filteredAssessments.length} évaluations) :</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={batchYearId}
                  onChange={(e) => setBatchYearId(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-xs font-bold text-foreground outline-none cursor-pointer"
                >
                  <option value="">Année auto (selon date)</option>
                  {years.map((year: any) => (
                    <option key={year.id} value={year.id}>
                      {year.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="1"
                  placeholder="Poids auto %"
                  value={batchWeight}
                  onChange={(e) => setBatchWeight(e.target.value)}
                  className="h-8 w-28 px-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-xs font-semibold text-foreground outline-none"
                />
                <button
                  type="button"
                  onClick={handleBatchReconcileAssessments}
                  disabled={batchProgress !== null}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#1a3673] hover:bg-blue-800 text-white text-xs font-bold shadow-2xs transition cursor-pointer disabled:opacity-60"
                >
                  {batchProgress ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        Réconciliation {batchProgress.done}/{batchProgress.total}...
                      </span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Réconcilier en lot ({filteredAssessments.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Scrollable Review List */}
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1 custom-scrollbar">
            {/* Assessments */}
            {filteredAssessments.map((assessment: any) => {
              const suggestedYear = inferYearIdFromDate(assessment.date, years);
              const suggestedWeight = inferDefaultWeight(assessment.type, assessment.weight);
              const isRattrapage = String(assessment.type || '').toLowerCase().includes('rattrap');

              return (
                <form
                  key={`a-${assessment.id}`}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 hover:border-blue-300 dark:hover:border-blue-800 p-3.5 transition-colors"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    try {
                      await api.patch(`/admin/academic-integrity/assessments/${assessment.id}`, {
                        academic_year_id: Number(form.get('year')),
                        type: form.get('type'),
                        weight: Number(form.get('weight')),
                      });
                      await queryClient.invalidateQueries({ queryKey: ['academic-integrity'] });
                      toast.success('Modalité réconciliée avec succès.');
                    } catch (error: any) {
                      toast.error(error.response?.data?.message || 'Réconciliation impossible.');
                    }
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1a3673] dark:text-blue-400 border border-blue-200/70 dark:border-blue-800 flex items-center justify-center shrink-0 mt-0.5">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-foreground dark:text-white truncate">
                          {assessment.module_name
                            ? cleanUtf8Text(assessment.module_name)
                            : `Module #${assessment.module_id}`}
                        </span>
                        {assessment.module_code && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-mono font-bold text-[#1a3673] dark:text-blue-300">
                            {assessment.module_code}
                          </span>
                        )}
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold',
                            isRattrapage
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          )}
                        >
                          {assessment.type || 'Exam'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-[11px] text-muted-foreground mt-0.5">
                        <span className="font-mono">Éval. #{assessment.id}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {assessment.date?.slice(0, 10) || 'Sans date'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      name="year"
                      required
                      defaultValue={suggestedYear}
                      aria-label="Année académique"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-foreground outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="">Année...</option>
                      {years.map((year: any) => (
                        <option key={year.id} value={year.id}>
                          {year.label}
                        </option>
                      ))}
                    </select>

                    <input
                      name="type"
                      required
                      maxLength={50}
                      defaultValue={assessment.type || 'Exam'}
                      aria-label="Type d'évaluation"
                      className="h-8 w-24 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-foreground outline-none focus:border-primary"
                    />

                    <div className="relative">
                      <input
                        name="weight"
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        required
                        defaultValue={suggestedWeight}
                        aria-label="Poids %"
                        className="h-8 w-20 pl-2.5 pr-6 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                      />
                      <span className="absolute right-2 top-1.5 text-[11px] font-bold text-slate-400 pointer-events-none">%</span>
                    </div>

                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#1a3673] hover:bg-blue-800 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Valider</span>
                    </button>
                  </div>
                </form>
              );
            })}

            {/* Student Identity Issues */}
            {filteredStudentIssues.map((issue: any) => {
              const meta = getReasonMeta(issue.reason);
              return (
                <form
                  key={`s-${issue.id}`}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 hover:border-purple-300 dark:hover:border-purple-800 p-3.5 transition-colors"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    try {
                      await api.patch(`/admin/academic-integrity/issues/${issue.id}/identity`, {
                        value: form.get('value'),
                      });
                      await queryClient.invalidateQueries({ queryKey: ['academic-integrity'] });
                      toast.success('Identité canonique réconciliée.');
                    } catch (error: any) {
                      toast.error(error.response?.data?.message || 'Correction impossible.');
                    }
                  }}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border border-purple-200/70 dark:border-purple-800 flex items-center justify-center shrink-0 mt-0.5">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-foreground dark:text-white">
                          {issue.student_name
                            ? cleanUtf8Text(issue.student_name)
                            : `Étudiant #${issue.entity_id}`}
                        </span>
                        {issue.student_cne && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                            {issue.student_cne}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300">
                          {meta.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{meta.label}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      name="value"
                      type={meta.isDate ? 'date' : 'text'}
                      required
                      placeholder={meta.placeholder}
                      defaultValue={meta.isDate ? issue.student_birth_date || '' : ''}
                      aria-label={`Valeur vérifiée pour ${issue.student_name || `étudiant ${issue.entity_id}`}`}
                      className="h-8 w-52 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-foreground outline-none focus:border-primary"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Enregistrer</span>
                    </button>
                  </div>
                </form>
              );
            })}

            {filteredAssessments.length === 0 && filteredStudentIssues.length === 0 && (
              <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                Aucun contrôle ne correspond à votre filtre.
              </div>
            )}
          </div>

          {/* Footer + Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-amber-200/60 dark:border-amber-900/40 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Vérifiez les pièces du dossier avant chaque correction. Aucun historique n’est supprimé automatiquement.</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((v) => v - 1)}
                className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono font-bold">
                Page {page} / {data.data?.last_page || 1}
              </span>
              <button
                type="button"
                disabled={page >= (data.data?.last_page || 1)}
                onClick={() => setPage((v) => v + 1)}
                className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
