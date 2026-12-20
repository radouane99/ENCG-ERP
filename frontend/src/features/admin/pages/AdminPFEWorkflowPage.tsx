import { useState, useMemo } from 'react';
import {
  GraduationCap,
  Loader2,
  Sparkles,
  ChevronRight,
  User,
  UserCheck,
  Clock,
  Calendar,
  Search,
  Kanban,
  Award,
  MapPin,
  Printer,
  Check,
  Users,
  FileDown,
  Plus,
  X,
  RefreshCw,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@shared/lib/api';
import { cn } from '@shared/lib/utils';
import { toast } from 'sonner';
import { printPfeConvocation } from '../utils/printPfeConvocation';

const STAGES = [
  { key: 'soumis', label: 'Soumis', icon: '📥', color: 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700', nextStatus: 'under_review', nextLabel: '→ Passer en revue' },
  { key: 'en_revue', label: 'En Revue', icon: '🔍', color: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900', nextStatus: 'validated', nextLabel: '→ Valider' },
  { key: 'valide', label: 'Validé', icon: '✅', color: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900', nextStatus: 'assigned', nextLabel: '→ Affecter encadrant' },
  { key: 'encadreur_affecte', label: 'Encadrant Affecté', icon: '👨‍🏫', color: 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900', nextStatus: 'completed', nextLabel: '→ Marquer soutenu' },
  { key: 'soutenance', label: 'Soutenu', icon: '🎓', color: 'bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900', nextStatus: null, nextLabel: null },
];

export default function AdminPFEWorkflowPage() {
  const [activeTab, setActiveTab] = useState<'kanban' | 'jurys' | 'evaluation'>('kanban');
  const [search, setSearch] = useState('');
  const [selectedSoutenanceId, setSelectedSoutenanceId] = useState<number | null>(null);
  const [writtenScore, setWrittenScore] = useState<number>(15);
  const [oralScore, setOralScore] = useState<number>(16);
  const [pvRemarks, setPvRemarks] = useState<string>('');
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  // Schedule Jury Modal form state
  const [scheduleForm, setScheduleForm] = useState({
    internship_id: '',
    date_time: '',
    room_id: '',
    president_id: '',
    examiner_id: '',
  });

  const qc = useQueryClient();

  // 1. Real PFE Workflow Kanban data
  const { data: pfeData, isLoading: isLoadingPfe, refetch: refetchPfe } = useQuery({
    queryKey: ['pfe-workflow'],
    queryFn: async () => {
      const res = await api.get('/admin/pfe/workflow');
      return res.data;
    },
  });

  // 2. Real Soutenances & Jurys from PostgreSQL (ZERO mock fallback)
  const {
    data: soutenances = [],
    isLoading: loadingSoutenances,
    refetch: refetchSoutenances,
  } = useQuery<any[]>({
    queryKey: ['admin-soutenances-list'],
    queryFn: async () => {
      const res = await api.get('/soutenances');
      const list = res.data?.data || res.data;
      return Array.isArray(list) ? list : [];
    },
  });

  // 3. Real Options (Professors & Rooms) + Internships for Scheduling Modal
  const { data: optionsData } = useQuery({
    queryKey: ['admin-internships-options'],
    queryFn: async () => {
      const res = await api.get('/admin/internships/options');
      return res.data;
    },
    enabled: showScheduleModal,
  });

  const { data: internshipsData } = useQuery({
    queryKey: ['admin-internships-schedulable'],
    queryFn: async () => {
      const res = await api.get('/admin/internships?per_page=100');
      const items = res.data?.data || res.data?.internships || [];
      return Array.isArray(items) ? items : [];
    },
    enabled: showScheduleModal,
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      api.patch(`/admin/pfe/${id}/status`, { status }),
    onSuccess: () => {
      toast.success('Statut PFE mis à jour avec succès.');
      qc.invalidateQueries({ queryKey: ['pfe-workflow'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erreur lors de la mise à jour du statut.');
    },
  });

  const scheduleMutation = useMutation({
    mutationFn: (payload: {
      internship_id: number;
      date_time: string;
      room_id: number;
      president_id: number;
      examiner_id: number;
    }) => api.post('/admin/internships/soutenances', payload),
    onSuccess: (res) => {
      toast.success(res.data?.message || 'Soutenance planifiée avec succès !');
      setShowScheduleModal(false);
      setScheduleForm({ internship_id: '', date_time: '', room_id: '', president_id: '', examiner_id: '' });
      qc.invalidateQueries({ queryKey: ['admin-soutenances-list'] });
      qc.invalidateQueries({ queryKey: ['pfe-workflow'] });
    },
    onError: (err: any) => {
      const firstErr = err?.response?.data?.errors
        ? (Object.values(err.response.data.errors).flat()[0] as string)
        : null;
      toast.error(firstErr || err?.response?.data?.message || 'Impossible de planifier cette soutenance.');
    },
  });

  const evaluateMutation = useMutation({
    mutationFn: ({
      soutenanceId,
      grade,
      remarks,
      criteria,
    }: {
      soutenanceId: number;
      grade: number;
      remarks: string;
      criteria: Record<string, number>;
    }) =>
      api.post(`/professor/internships/soutenances/${soutenanceId}/evaluate`, {
        grade,
        remarks: remarks.trim() || undefined,
        criteria,
      }),
    onSuccess: (res) => {
      toast.success(res.data?.message || 'PV de soutenance enregistré et clôturé en base.');
      qc.invalidateQueries({ queryKey: ['admin-soutenances-list'] });
      qc.invalidateQueries({ queryKey: ['pfe-workflow'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible de valider le PV de soutenance.');
    },
  });

  const computedScore = useMemo(
    () => Math.round((writtenScore * 0.4 + oralScore * 0.6) * 100) / 100,
    [writtenScore, oralScore]
  );

  const getMention = (score: number) => {
    if (score >= 18) return 'Très Honorable avec Félicitations du Jury';
    if (score >= 16) return 'Très Honorable';
    if (score >= 14) return 'Honorable';
    if (score >= 12) return 'Assez Bien';
    if (score >= 10) return 'Passable';
    return 'Ajourné';
  };

  const selectedSoutenance = useMemo(() => {
    if (soutenances.length === 0) return null;
    if (selectedSoutenanceId) {
      return soutenances.find((s) => Number(s.id) === Number(selectedSoutenanceId)) || soutenances[0];
    }
    return soutenances[0];
  }, [soutenances, selectedSoutenanceId]);

  const handlePrintJuryConvocation = (s: any) => {
    printPfeConvocation(s);
    toast.success(`Convocation officielle générée pour ${s.student}.`);
  };

  const handleDownloadConvocationPdf = (s: any) => {
    if (s.id) {
      window.open(`/api/soutenances/${s.id}/convocation-pdf`, '_blank');
    } else {
      handlePrintJuryConvocation(s);
    }
  };

  const handleDownloadPvPdf = (s: any) => {
    if (s?.id) {
      window.open(`/api/professor/internships/soutenances/${s.id}/pv`, '_blank');
    }
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleForm.internship_id || !scheduleForm.date_time || !scheduleForm.room_id || !scheduleForm.president_id || !scheduleForm.examiner_id) {
      toast.error('Veuillez renseigner tous les champs obligatoires.');
      return;
    }
    if (scheduleForm.president_id === scheduleForm.examiner_id) {
      toast.error('Le Président du jury et le Rapporteur doivent être deux enseignants distincts.');
      return;
    }
    scheduleMutation.mutate({
      internship_id: Number(scheduleForm.internship_id),
      date_time: scheduleForm.date_time,
      room_id: Number(scheduleForm.room_id),
      president_id: Number(scheduleForm.president_id),
      examiner_id: Number(scheduleForm.examiner_id),
    });
  };

  const stages = pfeData?.stages ?? {};
  const stats = pfeData?.stats ?? {};
  const currentSessionLabel = useMemo(() => {
    const now = new Date();
    const month = now.toLocaleDateString('fr-FR', { month: 'long' });
    return `Session ${month.charAt(0).toUpperCase() + month.slice(1)} ${now.getFullYear()}`;
  }, []);

  const filterPfe = (list: any[]) => {
    if (!search.trim()) return list;
    const q = search.toLowerCase().trim();
    return list.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        p.student_name?.toLowerCase().includes(q) ||
        p.supervisor_name?.toLowerCase().includes(q)
    );
  };

  const filteredSoutenances = useMemo(() => {
    if (!search.trim()) return soutenances;
    const q = search.toLowerCase().trim();
    return soutenances.filter(
      (s) =>
        s.student?.toLowerCase().includes(q) ||
        s.topic?.toLowerCase().includes(q) ||
        s.filiere?.toLowerCase().includes(q) ||
        s.room?.toLowerCase().includes(q) ||
        s.president?.toLowerCase().includes(q)
    );
  }, [soutenances, search]);

  return (
    <div className="max-w-[1700px] mx-auto space-y-8 font-sans animate-in fade-in pb-24">
      {/* ── Hero Banner ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden p-8 md:p-10 text-white border border-purple-900/40 erp-page-banner">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap className="w-8 h-8 md:w-10 md:h-10 text-amber-400" />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 bg-purple-500/20 text-purple-200 px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-2 border border-purple-400/30">
                <Sparkles className="w-4 h-4 text-amber-400" /> Hub PFE & Soutenances 360° — ENCG Fès
              </div>
              <h1 className="text-white leading-tight erp-page-title">
                Pilotage des Stages, PFE & Jurys de Soutenance
              </h1>
              <p className="text-blue-100/90 text-xs md:text-sm font-medium mt-1 max-w-2xl">
                Suivi unifié du cycle complet : dépôt des sujets, conventions de stage, revue pédagogique, planification des jurys et PVs officiels.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher PFE, étudiant, salle..."
                className="pl-9 pr-4 py-2.5 bg-white/10 border border-white/20 text-xs font-bold text-white placeholder:text-white/50 outline-none focus:ring-2 focus:ring-white/30 w-64 rounded-[var(--control-radius)]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                void refetchPfe();
                void refetchSoutenances();
              }}
              className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-white cursor-pointer transition-colors"
              title="Actualiser les données en direct"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Real PostgreSQL Statistics Strip (0 fake fallback numbers) */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-6 border-t border-white/10 mt-6">
          {[
            { label: 'TOTAL PFE', value: stats.total ?? 0 },
            { label: 'SOUMIS', value: stats.soumis ?? 0 },
            { label: 'EN REVUE', value: stats.en_revue ?? 0 },
            { label: 'VALIDÉS', value: stats.valides ?? 0 },
            { label: 'JURYS PLANIFIÉS', value: soutenances.length },
            { label: 'SOUTENUS & VALIDÉS', value: stats.soutenus ?? 0 },
          ].map((s) => (
            <div key={s.label} className="p-3 rounded-2xl bg-white/10 border border-white/15 text-center">
              <span className="text-[9px] font-bold uppercase tracking-wider text-blue-200 block">{s.label}</span>
              <span className="text-2xl font-bold text-white font-mono mt-1 block">{s.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Mode Switcher Tabs ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 bg-card p-2 rounded-2xl border border-border shadow-sm overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('kanban')}
          className={cn(
            'flex items-center gap-2.5 px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap',
            activeTab === 'kanban'
              ? 'bg-[#1a3673] text-white shadow-md'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          <Kanban className="w-4 h-4 text-purple-400" />
          <span>1. Pipeline PFE & Conventions (Kanban)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('jurys')}
          className={cn(
            'flex items-center gap-2.5 px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap',
            activeTab === 'jurys'
              ? 'bg-[#1a3673] text-white shadow-md'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          <Users className="w-4 h-4 text-amber-400" />
          <span>2. Programmation des Jurys ({soutenances.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('evaluation')}
          className={cn(
            'flex items-center gap-2.5 px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap',
            activeTab === 'evaluation'
              ? 'bg-[#1a3673] text-white shadow-md'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          <Award className="w-4 h-4 text-emerald-400" />
          <span>3. Grille d'Évaluation & PV Officiel</span>
        </button>
      </div>

      {/* ── TAB 1: KANBAN WORKFLOW ──────────────────────────────────────────── */}
      {activeTab === 'kanban' && (
        <div className="space-y-6 animate-in fade-in">
          {isLoadingPfe ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
              {STAGES.map((stage) => {
                const items = filterPfe(stages[stage.key] ?? []);
                return (
                  <div key={stage.key} className={cn('rounded-2xl border p-4 space-y-3', stage.color)}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{stage.icon}</span>
                        <span className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-foreground">
                          {stage.label}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-foreground text-[10px] font-bold">
                        {items.length}
                      </span>
                    </div>

                    <div className="space-y-2 max-h-[460px] overflow-y-auto">
                      {items.length === 0 ? (
                        <p className="text-center text-xs text-slate-400 py-8">Aucun PFE dans cette étape</p>
                      ) : (
                        items.map((pfe: any) => (
                          <div key={pfe.id} className="bg-card rounded-2xl p-3.5 shadow-sm border border-border space-y-2.5">
                            <p className="font-bold text-xs text-foreground dark:text-white line-clamp-2">
                              {pfe.title || 'Titre non défini'}
                            </p>

                            <div className="space-y-1 text-[11px]">
                              {pfe.student_name && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <User className="w-3.5 h-3.5 text-primary" /> {pfe.student_name}
                                </div>
                              )}
                              {pfe.supervisor_name && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" /> Encadrant : {pfe.supervisor_name}
                                </div>
                              )}
                              {pfe.soutenance_date && (
                                <div className="flex items-center gap-1.5 text-purple-500 font-bold">
                                  <Calendar className="w-3.5 h-3.5" /> {new Date(pfe.soutenance_date).toLocaleDateString('fr-FR')}
                                </div>
                              )}
                            </div>

                            {stage.nextStatus ? (
                              <button
                                type="button"
                                onClick={() => moveMutation.mutate({ id: pfe.id, status: stage.nextStatus! })}
                                disabled={moveMutation.isPending}
                                className="w-full py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-[10px] font-bold cursor-pointer transition-colors flex items-center justify-center gap-1 shadow-sm"
                              >
                                {moveMutation.isPending ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                                {stage.nextLabel}
                              </button>
                            ) : (
                              <div className="w-full py-1.5 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 rounded-xl text-[10px] font-bold text-center">
                                ✅ Soutenu & Validé
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: JURYS & SOUTENANCES ──────────────────────────────────────── */}
      {activeTab === 'jurys' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-card border border-border rounded-2xl shadow-sm">
            <div>
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                <span>Programmation & Déploiement des Jurys de Soutenance</span>
              </h3>
              <p className="text-xs text-muted-foreground">
                Attribution réelle des salles, présidents et rapporteurs (enregistrée en base PostgreSQL).
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowScheduleModal(true)}
              className="px-5 py-3 bg-[#1a3673] hover:bg-[#142a5a] text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-md flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Programmer une Soutenance</span>
            </button>
          </div>

          {loadingSoutenances ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filteredSoutenances.length === 0 ? (
            <div className="p-12 bg-card border border-border rounded-2xl text-center space-y-3">
              <GraduationCap className="w-10 h-10 text-muted-foreground mx-auto opacity-60" />
              <p className="text-sm font-bold text-foreground">Aucune soutenance planifiée pour le moment</p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Cliquez sur « Programmer une Soutenance » pour affecter une salle, une date et un jury officiel à un stage validé.
              </p>
              <button
                type="button"
                onClick={() => setShowScheduleModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1a3673] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Programmer la première soutenance
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredSoutenances.map((s) => (
                <div
                  key={s.id}
                  className={cn(
                    'p-6 rounded-2xl border bg-card shadow-sm space-y-4 transition-all hover:border-indigo-400/80',
                    s.status === 'COMPLETED' ? 'border-emerald-300/60 dark:border-emerald-800/60' : 'border-border'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 bg-primary/5 dark:bg-indigo-950/60 text-primary dark:text-indigo-300 border border-primary/20 rounded-xl text-xs font-bold">
                      🎓 {s.student}
                    </span>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border',
                        s.status === 'COMPLETED'
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                          : s.status === 'CANCELLED'
                            ? 'bg-rose-100 text-rose-700 border-rose-200'
                            : 'bg-blue-100 text-blue-700 border-blue-200'
                      )}
                    >
                      {s.status === 'COMPLETED'
                        ? `✅ Évaluée (${s.score ?? '—'}/20)`
                        : s.status === 'CANCELLED'
                          ? 'Annulée'
                          : '📅 Planifiée'}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-foreground line-clamp-2">{s.topic}</h4>
                    <p className="text-xs text-primary dark:text-indigo-400 font-bold mt-0.5">{s.filiere}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground pt-2 border-t border-border">
                    <span className="flex items-center gap-1.5 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-primary" /> {s.date}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono">
                      <Clock className="w-3.5 h-3.5 text-primary" /> {s.time}
                    </span>
                    <span className="flex items-center gap-1.5 font-bold col-span-2 text-foreground">
                      <MapPin className="w-3.5 h-3.5 text-amber-500" /> {s.room}
                    </span>
                  </div>

                  <div className="p-3 bg-muted/40 rounded-2xl text-[11px] space-y-1 border border-border">
                    <p><strong>Président :</strong> {s.president}</p>
                    <p><strong>Encadrant :</strong> {s.encadrant}</p>
                    <p><strong>Rapporteur :</strong> {s.rapporteur}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handlePrintJuryConvocation(s)}
                      className="flex-1 py-2.5 bg-[#002147] hover:bg-[#00152e] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all active:scale-95"
                    >
                      <Printer className="w-3.5 h-3.5 text-amber-400" />
                      <span>Convocation</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadConvocationPdf(s)}
                      className="p-2.5 bg-muted hover:bg-muted/80 text-foreground font-bold text-xs rounded-xl flex items-center justify-center border border-border cursor-pointer transition-colors"
                      title="Télécharger la convocation PDF officielle"
                    >
                      <FileDown className="w-3.5 h-3.5 text-primary dark:text-blue-400" />
                    </button>

                    {s.status === 'COMPLETED' ? (
                      <button
                        type="button"
                        onClick={() => handleDownloadPvPdf(s)}
                        className="py-2.5 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>PV PDF</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSoutenanceId(s.id);
                          setActiveTab('evaluation');
                        }}
                        className="py-2.5 px-3.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>Évaluer</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: GRILLE D'ÉVALUATION & PV OFFICIEL (100% PERSISTÉ) ────────── */}
      {activeTab === 'evaluation' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="p-6 md:p-8 bg-card border border-border rounded-2xl shadow-sm space-y-6 max-w-4xl mx-auto">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div>
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  <span>Grille d'Évaluation & Procès-Verbal de Soutenance</span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  Barème officiel ENCG Fès : Mémoire écrit (40%) + Présentation & Réponses (60%).
                </p>
              </div>

              <span className="px-3 py-1 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 rounded-xl text-xs font-bold">
                {currentSessionLabel}
              </span>
            </div>

            {soutenances.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground space-y-3">
                <p>Aucune soutenance enregistrée à évaluer pour le moment.</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('jurys');
                    setShowScheduleModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#1a3673] text-white rounded-xl font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Programmer une soutenance
                </button>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                    Candidat à évaluer
                  </label>
                  <select
                    value={selectedSoutenance?.id ?? ''}
                    onChange={(e) => setSelectedSoutenanceId(Number(e.target.value))}
                    className="w-full bg-background border border-input px-4 py-3 text-xs font-bold text-foreground focus:outline-none rounded-[var(--control-radius)]"
                  >
                    {soutenances.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student} — {s.topic} ({s.status === 'COMPLETED' ? `Déjà évaluée : ${s.score}/20` : s.date})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Weighted Rubric Sliders (40% + 60%) */}
                <div className="space-y-5 p-5 bg-muted/40 rounded-2xl border border-border">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>1. Qualité du Mémoire Écrit (40%)</span>
                      <span className="font-mono text-primary">{writtenScore} / 20</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={0.5}
                      value={writtenScore}
                      onChange={(e) => setWrittenScore(Number(e.target.value))}
                      className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#1a3673]"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>2. Présentation Orale & Réponses au Jury (60%)</span>
                      <span className="font-mono text-primary">{oralScore} / 20</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={0.5}
                      value={oralScore}
                      onChange={(e) => setOralScore(Number(e.target.value))}
                      className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#1a3673]"
                    />
                  </div>

                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block">
                        Note Finale Pondérée & Mention
                      </span>
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-200">
                        {getMention(computedScore)}
                      </span>
                    </div>
                    <span className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                      {computedScore.toFixed(2)} / 20
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5">
                      Observations & Recommandations du Jury
                    </label>
                    <textarea
                      rows={3}
                      value={pvRemarks}
                      onChange={(e) => setPvRemarks(e.target.value)}
                      placeholder="Ex. Très bonne maîtrise du terrain, corrections mineures demandées sur l'annexe 2..."
                      className="w-full bg-background border border-input px-3.5 py-2.5 text-xs text-foreground rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1a3673]/20"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border">
                  {selectedSoutenance?.status === 'COMPLETED' && (
                    <button
                      type="button"
                      onClick={() => handleDownloadPvPdf(selectedSoutenance)}
                      className="w-full sm:w-auto px-5 py-3 bg-[#002147] hover:bg-[#00152e] text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 text-amber-400" />
                      <span>Télécharger le PV Officiel PDF</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!selectedSoutenance || evaluateMutation.isPending || selectedSoutenance.status === 'COMPLETED'}
                    onClick={() => {
                      if (!selectedSoutenance) return;
                      evaluateMutation.mutate({
                        soutenanceId: selectedSoutenance.id,
                        grade: computedScore,
                        remarks: pvRemarks,
                        criteria: {
                          'Mémoire écrit (40%)': writtenScore,
                          'Présentation & Réponses (60%)': oralScore,
                        },
                      });
                    }}
                    className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-2xl shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {evaluateMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>
                      {selectedSoutenance?.status === 'COMPLETED'
                        ? 'PV déjà validé et clôturé'
                        : 'Enregistrer & Valider le PV Officiel'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL: PROGRAMMER UNE SOUTENANCE / JURY ─────────────────────────── */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-[#1a3673] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5 text-amber-300" />
                <h3 className="font-bold text-sm">Programmer une Soutenance PFE</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">
                  Stage / Candidat PFE *
                </label>
                <select
                  required
                  value={scheduleForm.internship_id}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, internship_id: e.target.value }))}
                  className="w-full bg-background border border-input rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                >
                  <option value="">Sélectionner un stage...</option>
                  {(internshipsData || []).map((st: any) => (
                    <option key={st.id} value={st.id}>
                      #{st.id} — {st.student?.user?.name || 'Étudiant'} ({st.company_name || st.title || 'Stage'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">
                    Date & Heure *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={scheduleForm.date_time}
                    onChange={(e) => setScheduleForm((f) => ({ ...f, date_time: e.target.value }))}
                    className="w-full bg-background border border-input rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">
                    Salle / Amphithéâtre *
                  </label>
                  <select
                    required
                    value={scheduleForm.room_id}
                    onChange={(e) => setScheduleForm((f) => ({ ...f, room_id: e.target.value }))}
                    className="w-full bg-background border border-input rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                  >
                    <option value="">Choisir une salle...</option>
                    {(optionsData?.rooms || []).map((r: any) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">
                    Président du Jury *
                  </label>
                  <select
                    required
                    value={scheduleForm.president_id}
                    onChange={(e) => setScheduleForm((f) => ({ ...f, president_id: e.target.value }))}
                    className="w-full bg-background border border-input rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                  >
                    <option value="">Choisir un enseignant...</option>
                    {(optionsData?.professors || []).map((p: any) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">
                    Rapporteur / Examinateur *
                  </label>
                  <select
                    required
                    value={scheduleForm.examiner_id}
                    onChange={(e) => setScheduleForm((f) => ({ ...f, examiner_id: e.target.value }))}
                    className="w-full bg-background border border-input rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                  >
                    <option value="">Choisir un enseignant...</option>
                    {(optionsData?.professors || []).map((p: any) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={scheduleMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-[#1a3673] hover:bg-[#142a5a] text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {scheduleMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  Planifier la soutenance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
