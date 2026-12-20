import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { GradeSaveQueue } from '../model/GradeSaveQueue';
import { parsePastedGrades } from '../model/gradePasteParser';
import { toast } from 'sonner';
import { gradesApi } from '@shared/api/grades';
import { CheckCircle2, AlertCircle, Loader2, RefreshCw, Search } from 'lucide-react';
import { cn } from '@shared/lib/utils';
import { decisionFromScore } from '@shared/lib/lmd';
import LmdLegend from '@shared/components/academic/LmdLegend';
import LmdBadge from '@shared/components/academic/LmdBadge';
import PageHeader from '@shared/components/layout/PageHeader';

type FilterMode = 'all' | 'pending' | 'failing' | 'absent';

export default function GradeEntry() {
  const params = useParams();
  return <GradeEntryGrid key={`${params.moduleId}:${params.groupId}`} />;
}

function GradeEntryGrid() {
  const versionsRef = React.useRef(new Map<number, { cc_version: number; exam_version: number }>());
  const saveRef = React.useRef<(rows: any[]) => Promise<void>>(async () => {});
  const queueRef = React.useRef<GradeSaveQueue<any> | null>(null);
  if (!queueRef.current) queueRef.current = new GradeSaveQueue((rows) => saveRef.current(rows));

  const [students, setStudents] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  const params = useParams();
  const moduleId = params.moduleId ? Number(params.moduleId) : null;
  const groupId = params.groupId ? Number(params.groupId) : null;

  const fetchGrid = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError('');
      if (!moduleId || !groupId) {
        console.error('ModuleId and groupId are required for GradeEntry');
        setStudents([]);
        setMeta(null);
        return;
      }
      const res = await gradesApi.getGradeGrid(moduleId, groupId);
      setStudents(res.data);
      versionsRef.current = new Map(
        res.data.map((row: any) => [row.id, { cc_version: row.cc_version, exam_version: row.exam_version }])
      );
      setMeta(res.meta);
    } catch (error: any) {
      console.error('Erreur chargement grille:', error);
      setLoadError(error.response?.data?.message || 'Impossible de charger cette grille.');
    } finally {
      setIsLoading(false);
    }
  }, [moduleId, groupId]);

  useEffect(() => {
    fetchGrid();
  }, [fetchGrid]);

  const handleSave = async (updates: any[]) => {
    if (!moduleId || !groupId) {
      console.error('Module ID and Group ID are required to save grades');
      return;
    }
    try {
      setSaveStatus('saving');
      const res = await gradesApi.saveGrades(
        moduleId,
        groupId,
        updates.map((row) => ({ ...row, ...versionsRef.current.get(row.student_id) }))
      );
      for (const row of res.calculated_results) {
        versionsRef.current.set(row.student_id, { cc_version: row.cc_version, exam_version: row.exam_version });
      }

      setStudents((prev) =>
        prev.map((st) => {
          const result = res.calculated_results.find((r: any) => r.student_id === st.id);
          if (result) {
            return { ...st, average: result.average, status: result.status };
          }
          return st;
        })
      );

      setSaveStatus('saved');
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
      setSaveStatus('error');
      toast.error('Modifications non enregistrées. Réessayez ou rechargez après un conflit.');
      throw error;
    }
  };

  saveRef.current = handleSave;
  useEffect(() => {
    const preventLoss = (event: BeforeUnloadEvent) => {
      if (queueRef.current?.dirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', preventLoss);
    const queue = queueRef.current;
    return () => {
      window.removeEventListener('beforeunload', preventLoss);
      void queue?.flush().catch(() => {});
    };
  }, []);

  const enqueueStudentRow = (st: any) => {
    queueRef.current?.enqueue({
      student_id: st.id,
      cc: st.cc,
      exam: st.exam,
      cc_absent: Boolean(st.cc_absent),
      exam_absent: Boolean(st.exam_absent),
    });
  };

  const handleCellChange = (id: number, field: 'cc' | 'exam', value: string) => {
    const clean = value.replace(',', '.');
    const numValue = clean === '' ? null : parseFloat(clean);
    if (numValue !== null && (Number.isNaN(numValue) || numValue < 0 || numValue > 20)) {
      return;
    }

    setStudents((prev) => {
      const updated = prev.map((st) =>
        st.id === id ? { ...st, [field]: numValue, [`${field}_absent`]: false } : st
      );
      const changed = updated.find((st) => st.id === id);
      if (changed) enqueueStudentRow(changed);
      return updated;
    });
  };

  const handleToggleAbsent = (id: number, field: 'cc' | 'exam') => {
    const absentKey = `${field}_absent` as 'cc_absent' | 'exam_absent';
    setStudents((prev) => {
      const updated = prev.map((st) => {
        if (st.id !== id) return st;
        const nextAbsent = !st[absentKey];
        return {
          ...st,
          [absentKey]: nextAbsent,
          [field]: nextAbsent ? null : st[field],
        };
      });
      const changed = updated.find((st) => st.id === id);
      if (changed) enqueueStudentRow(changed);
      return updated;
    });
  };

  const stats = useMemo(() => {
    let completed = 0;
    let absent = 0;
    let failing = 0;
    let sumAvg = 0;
    let avgCount = 0;
    let passed = 0;

    for (const st of students) {
      const hasCc = st.cc !== null && st.cc !== undefined || Boolean(st.cc_absent);
      const hasExam = st.exam !== null && st.exam !== undefined || Boolean(st.exam_absent);
      if (hasCc && hasExam) completed++;
      if (st.cc_absent || st.exam_absent) absent++;
      if (st.average !== null && st.average !== undefined && !Number.isNaN(Number(st.average))) {
        const num = Number(st.average);
        sumAvg += num;
        avgCount++;
        if (num >= 10) passed++;
        else failing++;
      }
    }

    const total = students.length;
    return {
      total,
      completed,
      pending: Math.max(0, total - completed),
      absent,
      failing,
      progressPct: total > 0 ? Math.round((completed / total) * 100) : 0,
      classAvg: avgCount > 0 ? (sumAvg / avgCount).toFixed(2) : '—',
      passRate: avgCount > 0 ? Math.round((passed / avgCount) * 100) : 0,
    };
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((st) => {
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const full = `${st.first_name || ''} ${st.last_name || ''} ${st.cne || ''} ${st.apogee || ''}`.toLowerCase();
        if (!full.includes(q)) return false;
      }
      if (filterMode === 'pending') {
        const hasCc = (st.cc !== null && st.cc !== undefined) || Boolean(st.cc_absent);
        const hasExam = (st.exam !== null && st.exam !== undefined) || Boolean(st.exam_absent);
        return !(hasCc && hasExam);
      }
      if (filterMode === 'absent') {
        return Boolean(st.cc_absent) || Boolean(st.exam_absent);
      }
      if (filterMode === 'failing') {
        return st.average !== null && st.average !== undefined && Number(st.average) < 10;
      }
      return true;
    });
  }, [students, searchTerm, filterMode]);

  const handleCellKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, field: 'cc' | 'exam') => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      for (let i = rowIndex + 1; i < filteredStudents.length; i++) {
        const el = document.getElementById(`ge-${field}-${i}`) as HTMLInputElement | null;
        if (el && !el.disabled) {
          el.focus();
          el.select();
          break;
        }
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      for (let i = rowIndex - 1; i >= 0; i--) {
        const el = document.getElementById(`ge-${field}-${i}`) as HTMLInputElement | null;
        if (el && !el.disabled) {
          el.focus();
          el.select();
          break;
        }
      }
    }
  };

  const handleColumnPaste = (e: React.ClipboardEvent<HTMLInputElement>, startIndex: number, field: 'cc' | 'exam') => {
    const raw = e.clipboardData.getData('text');
    if (!raw || (!raw.includes('\n') && !raw.includes('\t'))) return;
    e.preventDefault();

    const { entries, skippedCount } = parsePastedGrades(raw);
    if (entries.length === 0) {
      toast.error('Aucune note valide (0–20 ou ABS) détectée dans le presse-papiers.');
      return;
    }

    const absentKey = `${field}_absent` as 'cc_absent' | 'exam_absent';
    const targetIds = new Map<number, { value: number | null; absent: boolean }>();
    for (let offset = 0; offset < entries.length; offset++) {
      const target = filteredStudents[startIndex + offset];
      if (!target) break;
      const entry = entries[offset];
      targetIds.set(target.id, {
        value: entry.absent ? null : Number.parseFloat(entry.value),
        absent: entry.absent,
      });
    }

    setStudents((prev) => {
      const updated = prev.map((st) => {
        const patch = targetIds.get(st.id);
        if (!patch) return st;
        const nextRow = { ...st, [field]: patch.value, [absentKey]: patch.absent };
        enqueueStudentRow(nextRow);
        return nextRow;
      });
      return updated;
    });

    toast.success(
      `${targetIds.size} note(s) ${field.toUpperCase()} collée(s) depuis Excel${skippedCount > 0 ? ` (${skippedCount} ignorée(s))` : ''}.`
    );
  };

  return (
    <div className="space-y-5 animate-in max-w-7xl mx-auto">
      <PageHeader
        title="Saisie des Notes"
        subtitle={`${meta?.module_name || 'Module'} — ${meta?.group_name || 'Groupe'}`}
        actions={
          <div className="flex items-center gap-3">
            {saveStatus === 'saving' && (
              <span className="text-xs font-bold text-slate-400 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Sauvegarde auto...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5" /> Enregistré
              </span>
            )}
            {saveStatus === 'error' && (
              <button
                type="button"
                onClick={() => void queueRef.current?.flush().catch(() => {})}
                className="text-xs font-bold text-red-600 flex items-center gap-2"
                aria-live="polite"
              >
                <AlertCircle className="w-3.5 h-3.5" /> Non enregistré — Réessayer
              </button>
            )}
            <button
              aria-label="Recharger les notes"
              disabled={queueRef.current.dirty}
              onClick={fetchGrid}
              className="p-2 text-slate-400 hover:text-muted-foreground bg-card rounded-lg border border-border"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        }
      />

      {/* Live KPI & Progress Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-card rounded-2xl border border-border p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground mb-1.5">
            <span>Progression saisie</span>
            <span className="text-foreground">
              {stats.completed}/{stats.total} ({stats.progressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-[#1a3673] transition-all duration-300"
              style={{ width: `${stats.progressPct}%` }}
            />
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4 shadow-xs flex items-center justify-between">
          <span className="text-xs font-bold text-muted-foreground">Moyenne du groupe</span>
          <span className="text-xl font-bold text-foreground font-mono">{stats.classAvg} / 20</span>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4 shadow-xs flex items-center justify-between">
          <span className="text-xs font-bold text-muted-foreground">Taux de réussite (≥ 10)</span>
          <span className="text-xl font-bold text-emerald-600 font-mono">{stats.passRate}%</span>
        </div>
      </div>

      {/* Search & Quick Filters Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-card rounded-2xl border border-border p-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Rechercher un étudiant..."
            className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-border bg-background focus:outline-none focus:ring-2 focus:ring-[#1a3673]/20 focus:border-[#1a3673]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Tous (${stats.total})`, active: 'bg-[#1a3673] text-white' },
              { id: 'pending', label: `Manquantes (${stats.pending})`, active: 'bg-amber-500 text-white' },
              { id: 'failing', label: `< 10 (${stats.failing})`, active: 'bg-orange-600 text-white' },
              { id: 'absent', label: `Absents (${stats.absent})`, active: 'bg-rose-600 text-white' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilterMode(pill.id)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer',
                filterMode === pill.id ? pill.active : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {pill.label}
            </button>
          ))}
          <span className="hidden lg:inline-flex items-center ml-1 px-2.5 py-1 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-900 text-[11px] font-semibold text-[#1a3673] dark:text-indigo-300">
            Entrée/↓/↑ • Ctrl+V Excel
          </span>
        </div>
      </div>

      <LmdLegend />
      {loadError && (
        <p role="alert" className="rounded-lg border border-destructive p-3 text-destructive">
          {loadError}
        </p>
      )}
      {saveStatus === 'error' && (
        <button
          type="button"
          className="min-h-11 rounded-lg border border-input px-3"
          onClick={() => {
            if (queueRef.current?.discard()) {
              setSaveStatus('idle');
              void fetchGrid();
            }
          }}
        >
          Abandonner les modifications locales et recharger
        </button>
      )}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-[10px] text-slate-400 uppercase tracking-wider bg-muted/50 border-b border-border">
            <tr>
              <th className="px-6 py-4 font-bold">Étudiant</th>
              <th className="px-4 py-4 font-bold w-48">Note CC (50%)</th>
              <th className="px-4 py-4 font-bold w-48">Note Examen (50%)</th>
              <th className="px-6 py-4 font-bold text-center w-32">Moyenne</th>
              <th className="px-6 py-4 font-bold text-center">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
                  <Loader2 className="w-6 h-6 text-primary animate-spin mx-auto" />
                </td>
              </tr>
            ) : filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-xs font-medium text-muted-foreground">
                  Aucun étudiant ne correspond à ce filtre.
                </td>
              </tr>
            ) : (
              filteredStudents.map((st, idx) => (
                <tr key={st.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-3.5 font-bold text-foreground">
                    {st.first_name} {st.last_name}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        id={`ge-cc-${idx}`}
                        type="number"
                        min="0"
                        max="20"
                        step="0.25"
                        disabled={Boolean(st.cc_absent)}
                        className="w-full min-h-10 bg-card border border-border px-3 py-1.5 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-slate-300 rounded-[var(--control-radius)] disabled:bg-rose-50/60 disabled:text-rose-400"
                        placeholder={st.cc_absent ? 'ABS' : '—'}
                        value={st.cc_absent ? '' : (st.cc ?? '')}
                        onFocus={(e) => e.currentTarget.select()}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 'cc')}
                        onPaste={(e) => handleColumnPaste(e, idx, 'cc')}
                        onChange={(e) => handleCellChange(st.id, 'cc', e.target.value)}
                      />
                      <button
                        type="button"
                        title="Marquer Absent (CC)"
                        onClick={() => handleToggleAbsent(st.id, 'cc')}
                        className={cn(
                          'px-2 py-2 rounded-lg text-[10px] font-bold uppercase border transition-colors cursor-pointer shrink-0',
                          st.cc_absent
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-muted/50 text-muted-foreground border-border hover:border-rose-400 hover:text-rose-600'
                        )}
                      >
                        ABS
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        id={`ge-exam-${idx}`}
                        type="number"
                        min="0"
                        max="20"
                        step="0.25"
                        disabled={Boolean(st.exam_absent)}
                        className="w-full min-h-10 bg-card border border-border px-3 py-1.5 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-slate-300 rounded-[var(--control-radius)] disabled:bg-rose-50/60 disabled:text-rose-400"
                        placeholder={st.exam_absent ? 'ABS' : '—'}
                        value={st.exam_absent ? '' : (st.exam ?? '')}
                        onFocus={(e) => e.currentTarget.select()}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 'exam')}
                        onPaste={(e) => handleColumnPaste(e, idx, 'exam')}
                        onChange={(e) => handleCellChange(st.id, 'exam', e.target.value)}
                      />
                      <button
                        type="button"
                        title="Marquer Absent (Examen)"
                        onClick={() => handleToggleAbsent(st.id, 'exam')}
                        className={cn(
                          'px-2 py-2 rounded-lg text-[10px] font-bold uppercase border transition-colors cursor-pointer shrink-0',
                          st.exam_absent
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-muted/50 text-muted-foreground border-border hover:border-rose-400 hover:text-rose-600'
                        )}
                      >
                        ABS
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-3.5 text-center">
                    <span
                      className={cn(
                        'text-lg font-bold',
                        st.average === null
                          ? 'text-slate-300'
                          : st.average >= 12
                            ? 'text-emerald-600'
                            : st.average >= 10
                              ? 'text-amber-500'
                              : 'text-red-500'
                      )}
                    >
                      {st.average !== null ? st.average.toFixed(2) : '—'}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-center">
                    {(() => {
                      const code = decisionFromScore(st.average);
                      return code ? (
                        <LmdBadge decision={code} score={st.average} />
                      ) : (
                        <span className="inline-flex px-3 py-1 rounded-full text-xs font-bold bg-muted text-muted-foreground">
                          {st.status || '—'}
                        </span>
                      );
                    })()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
