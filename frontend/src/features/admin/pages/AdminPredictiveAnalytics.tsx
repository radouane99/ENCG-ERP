import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BrainCircuit,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Search,
  X,
  Download,
  Users,
  TrendingUp,
  Send,
  ExternalLink,
  CheckCircle2,
  BarChart3,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

interface AtRiskStudent {
  id: string;
  student_id?: number;
  cne?: string;
  name: string;
  avg_grade: number | null;
  grade_count?: number;
  absences: number;
  unjustified_absences?: number;
  risk_score: number;
  risk_level: 'high' | 'medium' | 'low';
  filiere: string;
  reason?: string;
}

interface FiliereBreakdown {
  filiere: string;
  total: number;
  high: number;
  medium: number;
  at_risk: number;
  avg_grade: number | null;
}

export default function AdminPredictiveAnalytics() {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | 'high' | 'medium'>('all');
  const [filiereFilter, setFiliereFilter] = useState<string>('all');
  const [notifyingId, setNotifyingId] = useState<string | null>(null);

  const { data: analyticsData, isLoading } = useQuery({
    queryKey: ['admin-predictive-analytics'],
    queryFn: () => api.get('/admin/predictive-analytics').then((res) => res.data.data),
    staleTime: 1000 * 60 * 5,
  });

  const refreshMutation = useMutation({
    mutationFn: () => api.post('/admin/predictive-analytics/refresh').then((res) => res.data.data),
    onSuccess: (data) => {
      queryClient.setQueryData(['admin-predictive-analytics'], data);
      toast.success('Analyse prédictive recalculée', {
        description: 'Scores de risque, moyennes et absences synchronisés depuis PostgreSQL.',
      });
    },
    onError: () => toast.error("Impossible de recalculer l'analyse pour le moment."),
  });

  const dropoutRisks = useMemo<AtRiskStudent[]>(
    () => analyticsData?.dropoutRisks || [],
    [analyticsData?.dropoutRisks],
  );
  const predictions = analyticsData?.predictions || [];
  const filiereBreakdown = useMemo<FiliereBreakdown[]>(
    () => analyticsData?.filiere_breakdown || [],
    [analyticsData?.filiere_breakdown],
  );
  const aiSummary: string = analyticsData?.ai_summary || '';
  const generatedAt: string | undefined = analyticsData?.generated_at;
  const totalStudents: number = analyticsData?.total_students ?? 0;
  const highRiskCount: number =
    analyticsData?.high_risk_count ?? dropoutRisks.filter((s) => s.risk_level === 'high').length;
  const mediumRiskCount: number =
    analyticsData?.medium_risk_count ?? dropoutRisks.filter((s) => s.risk_level === 'medium').length;

  const filiereOptions = useMemo(() => {
    const set = new Set<string>();
    filiereBreakdown.forEach((f) => set.add(f.filiere));
    dropoutRisks.forEach((s) => s.filiere && set.add(s.filiere));
    return Array.from(set).sort();
  }, [filiereBreakdown, dropoutRisks]);

  const filteredRisks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dropoutRisks.filter((s) => {
      if (riskFilter !== 'all' && s.risk_level !== riskFilter) return false;
      if (filiereFilter !== 'all' && s.filiere !== filiereFilter) return false;
      if (q) {
        const hay = `${s.name} ${s.cne || ''} ${s.filiere} ${s.reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dropoutRisks, riskFilter, filiereFilter, search]);

  const handleCopySummary = () => {
    if (!aiSummary) return;
    navigator.clipboard.writeText(aiSummary);
    setCopied(true);
    toast.success('Synthèse copiée dans le presse-papier.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNotifyStudent = async (student: AtRiskStudent) => {
    const studentId = student.student_id ?? Number(student.id);
    if (!studentId) return;
    setNotifyingId(student.id);
    try {
      const res = await api.post('/admin/predictive-analytics/notify', {
        student_id: studentId,
      });
      toast.success(res.data?.message || `Convocation envoyée à ${student.name}.`);
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          `Impossible d'envoyer la convocation à ${student.name}.`
      );
    } finally {
      setNotifyingId(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredRisks.length === 0) {
      toast.info('Aucun étudiant à exporter pour ce filtre.');
      return;
    }
    const headers = [
      'CNE',
      'Nom Complet',
      'Filière',
      'Moyenne (/20)',
      'Absences Totales',
      'Absences Non Justifiées',
      'Score Risque (%)',
      'Niveau',
      'Motif',
    ];
    const rows = filteredRisks.map((s) => [
      s.cne || '',
      s.name,
      s.filiere,
      s.avg_grade !== null ? String(s.avg_grade) : 'N/A',
      String(s.absences),
      String(s.unjustified_absences ?? s.absences),
      String(s.risk_score),
      s.risk_level === 'high' ? 'Élevé' : 'Modéré',
      s.reason || '',
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ENCG_Fes_Suivi_Decrochage_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Export CSV généré (${filteredRisks.length} étudiant(s)).`);
  };

  const kpiAccentMap: Record<string, { border: string; iconBg: string; Icon: any }> = {
    navy: { border: '#133A72', iconBg: 'bg-primary/10 text-primary', Icon: Users },
    emerald: { border: '#2A7B76', iconBg: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1]', Icon: TrendingUp },
    amber: { border: '#C88A1B', iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]', Icon: AlertTriangle },
    rose: { border: '#A31F24', iconBg: 'bg-[#A31F24]/12 text-[#A31F24] dark:text-[#E57376]', Icon: AlertTriangle },
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* ── Executive Hero Banner (Royal Fassi Zellige) ───────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0 text-white">
        <ZelligeFrieze height={4} className="relative z-10" />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-[#DFA642] text-[10px] font-bold uppercase tracking-[0.09em]">
                <KhatamStar size={11} className="text-[#DFA642]" />
                Analyse Prédictive & Vigilance Pédagogique
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-400/15 border border-emerald-300/25 text-emerald-200 text-[10px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Données réelles PostgreSQL
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight erp-page-title">
              Analytique & Prédictions Académiques
            </h1>

            <p className="text-blue-100/85 text-xs sm:text-sm leading-relaxed">
              Détection précoce des étudiants en difficulté à partir des notes réelles et des absences cumulées, avec convocation pédagogique ciblée et export pour conseil de classe.
            </p>

            {generatedAt && (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-blue-200/80 font-medium pt-0.5">
                <Clock className="w-3.5 h-3.5 text-[#DFA642]" />
                <span>Dernier calcul : {new Date(generatedAt).toLocaleString('fr-FR')}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRisks.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#DFA642]" />
              <span>Exporter CSV ({filteredRisks.length})</span>
            </button>

            <button
              type="button"
              onClick={() => refreshMutation.mutate()}
              disabled={refreshMutation.isPending || isLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFA642] to-[#ecc06b] hover:brightness-105 text-[#0B1F3F] text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', refreshMutation.isPending && 'animate-spin')} />
              <span>{refreshMutation.isPending ? 'Calcul en cours…' : "Recalculer l'analyse"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Executive Narrative Card ─────────────────────────────────────────── */}
      <div className="rounded-2xl bg-card erp-surface border border-border p-5 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary text-[#DFA642] flex items-center justify-center shrink-0">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-primary uppercase tracking-wider">
                Synthèse Exécutive
              </span>
              <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-primary/10 text-primary">
                Rapport Direction
              </span>
            </div>
            {isLoading ? (
              <div className="space-y-2 py-1">
                <div className="h-3.5 bg-muted rounded animate-pulse w-96 max-w-full" />
                <div className="h-3.5 bg-muted rounded animate-pulse w-72 max-w-full" />
              </div>
            ) : (
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                {aiSummary || 'Aucune synthèse disponible.'}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="p-2 rounded-lg border border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0 cursor-pointer"
          title="Copier la synthèse"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
        </button>
      </div>

      {/* ── KPI Row (3 Real Cards) ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {predictions.map((pred: any, idx: number) => {
          const style = kpiAccentMap[pred.tone] || kpiAccentMap.navy;
          const Icon = style.Icon;
          return (
            <div
              key={idx}
              className="rounded-2xl p-5 bg-card erp-surface border border-border flex flex-col justify-between"
              style={{ borderTopWidth: '3px', borderTopColor: style.border }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', style.iconBg)}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-muted text-muted-foreground">
                  Temps réel
                </span>
              </div>
              <div>
                <div className="text-3xl font-bold text-foreground tabular-nums leading-tight">
                  {pred.value}
                </div>
                <p className="text-xs font-bold text-foreground mt-1">{pred.label}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{pred.subtext}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Main Two-Column Grid ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left (7 cols): Alertes Décrochage & Suivi */}
        <div className="lg:col-span-7 bg-card erp-surface border border-border rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border/80">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
                  Étudiants sous Surveillance Pédagogique
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Classement par score de risque (Notes + Absences réelles)
                </p>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 tabular-nums">
              {filteredRisks.length} / {dropoutRisks.length} cas
            </span>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 py-3.5 border-b border-border/60">
            <div className="flex items-center gap-1.5">
              {[
                { key: 'all', label: `Tous (${dropoutRisks.length})` },
                { key: 'high', label: `Élevé (${highRiskCount})` },
                { key: 'medium', label: `Modéré (${mediumRiskCount})` },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setRiskFilter(pill.key as any)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                    riskFilter === pill.key
                      ? 'bg-[#1a3673] text-white'
                      : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
              {filiereOptions.length > 0 && (
                <div className="relative">
                  <SlidersHorizontal className="w-3 h-3 absolute left-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                  <select
                    value={filiereFilter}
                    onChange={(e) => setFiliereFilter(e.target.value)}
                    aria-label="Filtrer par filière"
                    className="h-8 pl-7 pr-6 rounded-lg border border-border bg-muted/40 text-xs font-semibold text-foreground outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="all">Toutes filières</option>
                    {filiereOptions.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Nom, CNE..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-7 rounded-lg border border-border bg-muted/40 text-xs outline-none focus:border-primary"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-2 text-muted-foreground cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* List */}
          <div className="mt-3.5 space-y-2.5 max-h-[540px] overflow-y-auto pr-1 flex-1">
            {isLoading ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                <RefreshCw className="w-5 h-5 mx-auto mb-2 animate-spin text-primary" />
                Analyse des dossiers étudiants en cours…
              </div>
            ) : filteredRisks.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-xl border border-dashed border-border bg-muted/20">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-600" />
                <p className="text-sm font-bold text-foreground">
                  {dropoutRisks.length === 0
                    ? 'Aucun étudiant en situation de risque détecté'
                    : 'Aucun étudiant ne correspond à ce filtre'}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {dropoutRisks.length === 0
                    ? 'Tous les étudiants actifs respectent les seuils de notes et d’assiduité.'
                    : 'Essayez de réinitialiser le filtre de filière ou de niveau de risque.'}
                </p>
              </div>
            ) : (
              filteredRisks.map((student) => {
                const isHigh = student.risk_level === 'high';
                const isSending = notifyingId === student.id;
                return (
                  <div
                    key={student.id}
                    className="p-3.5 rounded-xl border border-border bg-muted/25 hover:border-primary/40 transition-colors space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            'w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0',
                            isHigh ? 'bg-[#A31F24]' : 'bg-[#C88A1B]'
                          )}
                        >
                          {student.name?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-bold text-xs sm:text-sm text-foreground truncate">
                              {student.name}
                            </h4>
                            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-primary/10 text-primary">
                              {student.filiere}
                            </span>
                            {student.cne && (
                              <span className="text-[10px] font-mono text-muted-foreground">
                                {student.cne}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Moyenne :{' '}
                            <strong className="text-foreground">
                              {student.avg_grade !== null ? `${student.avg_grade}/20` : 'N/A'}
                            </strong>{' '}
                            · Absences :{' '}
                            <strong className="text-rose-600 dark:text-rose-400">
                              {student.absences}
                            </strong>
                            {typeof student.unjustified_absences === 'number' &&
                              student.unjustified_absences > 0 && (
                                <span className="text-muted-foreground">
                                  {' '}
                                  ({student.unjustified_absences} non just.)
                                </span>
                              )}
                          </p>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 tabular-nums',
                          isHigh
                            ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                            : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                        )}
                      >
                        {student.risk_score}% · {isHigh ? 'Élevé' : 'Modéré'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-500',
                            isHigh ? 'bg-[#A31F24]' : 'bg-[#C88A1B]'
                          )}
                          style={{ width: `${student.risk_score}%` }}
                        />
                      </div>
                      {student.reason && (
                        <p className="text-[11px] text-muted-foreground">{student.reason}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Link
                        to={`/admin/students/${student.student_id ?? student.id}`}
                        className="inline-flex items-center gap-1.5 h-7 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-[11px] font-semibold transition-colors"
                      >
                        <span>Voir dossier</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() => void handleNotifyStudent(student)}
                        className="inline-flex items-center gap-1.5 h-7 px-3 rounded-lg bg-[#1a3673] hover:bg-[#132957] text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isSending ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Send className="w-3 h-3 text-[#DFA642]" />
                        )}
                        <span>{isSending ? 'Envoi…' : 'Convoquer'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right (5 cols): Filière Breakdown + Model Transparency */}
        <div className="lg:col-span-5 space-y-5">
          {/* Répartition par Filière */}
          <div className="bg-card erp-surface border border-border rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Risques par Filière</h3>
                  <p className="text-[11px] text-muted-foreground">Cliquez une filière pour filtrer la liste</p>
                </div>
              </div>
              {filiereFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFiliereFilter('all')}
                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  Réinitialiser
                </button>
              )}
            </div>

            {filiereBreakdown.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                Aucune répartition disponible.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filiereBreakdown.map((row) => {
                  const pct = row.total > 0 ? Math.round((row.at_risk / row.total) * 100) : 0;
                  const selected = filiereFilter === row.filiere;
                  return (
                    <button
                      key={row.filiere}
                      type="button"
                      onClick={() => setFiliereFilter(selected ? 'all' : row.filiere)}
                      className={cn(
                        'w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1.5',
                        selected
                          ? 'bg-primary/8 border-primary/40'
                          : 'bg-muted/30 border-border hover:border-primary/30'
                      )}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">{row.filiere}</span>
                          {row.avg_grade !== null && (
                            <span className="text-[10px] text-muted-foreground tabular-nums">
                              Moy. {row.avg_grade}/20
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-foreground tabular-nums">
                          {row.at_risk}/{row.total} à risque ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden flex">
                        {row.high > 0 && (
                          <div
                            className="h-full bg-[#A31F24]"
                            style={{ width: `${(row.high / Math.max(row.total, 1)) * 100}%` }}
                          />
                        )}
                        {row.medium > 0 && (
                          <div
                            className="h-full bg-[#C88A1B]"
                            style={{ width: `${(row.medium / Math.max(row.total, 1)) * 100}%` }}
                          />
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                        <span>{row.high} élevé(s)</span>
                        <span>·</span>
                        <span>{row.medium} modéré(s)</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Méthodologie & Compteurs */}
          <div className="bg-card erp-surface border border-border rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-border/80">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <BrainCircuit className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Méthodologie de Scoring ENCG</h3>
                <p className="text-[11px] text-muted-foreground">Transparence du calcul sur données PostgreSQL</p>
              </div>
            </div>

            <div className="font-mono text-[11px] text-primary bg-primary/5 p-3 rounded-xl border border-primary/15 leading-relaxed">
              Score = max(0, (10 - Moyenne) × 8)
              <br />
              &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;+ min(45, Abs_NonJust × 5 + Abs_Just × 2)
              <span className="text-[10px] text-muted-foreground font-sans block mt-1.5">
                Seuils : Risque Élevé ≥ 60% · Risque Modéré ≥ 30%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="text-center p-3 rounded-xl bg-muted/40 border border-border">
                <p className="text-xl font-bold text-primary tabular-nums">{totalStudents}</p>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase mt-0.5">Analysés</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50">
                <p className="text-xl font-bold text-[#A31F24] dark:text-[#E57376] tabular-nums">{highRiskCount}</p>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase mt-0.5">Élevé</p>
              </div>
              <div className="text-center p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50">
                <p className="text-xl font-bold text-[#9A670E] dark:text-[#DFA642] tabular-nums">{mediumRiskCount}</p>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase mt-0.5">Modéré</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
