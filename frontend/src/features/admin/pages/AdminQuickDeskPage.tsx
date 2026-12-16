import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  BellRing,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  RefreshCcw,
  ShieldAlert,
  Stamp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@shared/lib/api';
import { cn } from '@shared/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

interface PendingRequest {
  id: number | string;
  student_name?: string;
  requester_name?: string;
  document_type?: string;
  type?: string;
  target_type?: string;
  created_at?: string;
  date?: string;
}

interface RecentActivityItem {
  id?: number | string;
  title?: string;
  description?: string;
  action?: string;
  time?: string;
  created_at?: string;
}

/**
 * Ultra-simple mobile-first "Bureau du Jour" page for ENCG Fès Administration & Scolarité.
 * Surfaces 4 live KPIs, 1-click document request approvals, 6 essential daily shortcuts,
 * and exam readiness without heavy charts or multi-panel desktop clutter.
 */
export default function AdminQuickDeskPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: statsData, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-dashboard-stats', 'all', 'all'],
    queryFn: async () => {
      const res = await api.get('/dashboard/stats', {
        params: { filiere: 'all', semester: 'all' },
      });
      return res.data?.data ?? {};
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, targetType }: { id: number | string; targetType: string }) => {
      if (targetType === 'professor') {
        return api.patch(`/admin/professor-document-requests/${id}/status`, { status: 'ready' });
      }
      return api.patch(`/admin/document-requests/${id}/status`, { status: 'ready' });
    },
    onSuccess: () => {
      toast.success('Demande validée avec succès.');
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Erreur lors de la validation.'),
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, targetType }: { id: number | string; targetType: string }) => {
      if (targetType === 'professor') {
        return api.patch(`/admin/professor-document-requests/${id}/status`, {
          status: 'rejected',
          rejection_reason: 'Rejeté depuis le Bureau du Jour',
        });
      }
      return api.patch(`/admin/document-requests/${id}/status`, {
        status: 'rejected',
        rejection_reason: 'Rejeté depuis le Bureau du Jour',
      });
    },
    onSuccess: () => {
      toast.info('Demande refusée.');
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Erreur lors du refus.'),
  });

  const studentsCount = Number(statsData?.activeStudentsCount ?? statsData?.studentsCount ?? 0);
  const pendingStudentsCount = Number(statsData?.pendingStudentsCount ?? 0);
  const professorsCount = Number(statsData?.professorsCount ?? 0);
  const atRiskCount = Number(statsData?.atRiskCount ?? 0);
  const pendingRequests: PendingRequest[] = Array.isArray(statsData?.pendingRequests)
    ? statsData.pendingRequests
    : [];
  const examStats = statsData?.examStats ?? null;
  const recentActivities: RecentActivityItem[] = Array.isArray(statsData?.recentActivities)
    ? statsData.recentActivities.slice(0, 5)
    : [];

  const firstName = (user?.name || 'Admin').split(' ')[0];
  const todayFormatted = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const essentialShortcuts = [
    {
      to: '/admin/guichet',
      label: 'Guichet Unique',
      sub: 'Attestations & SLA',
      icon: Stamp,
      badge: pendingRequests.length > 0 ? String(pendingRequests.length) : undefined,
      iconClass: 'bg-[#0B1F3F] text-[#DFA642]',
    },
    {
      to: '/academic/enrollments',
      label: 'Inscriptions TAFEM',
      sub: 'Dossiers & validations',
      icon: Trophy,
      badge: pendingStudentsCount > 0 ? `+${pendingStudentsCount}` : undefined,
      iconClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
    },
    {
      to: '/admin/grades/pv',
      label: 'Notes & PV Apogée',
      sub: 'Délibérations officielles',
      icon: FileSpreadsheet,
      iconClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
    },
    {
      to: '/admin/ai-timetable-scheduler',
      label: 'Emplois du Temps',
      sub: 'Planning & salles',
      icon: Calendar,
      iconClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
    },
    {
      to: '/admin/global-control',
      label: 'Contrôle Global',
      sub: 'Visiteurs & sécurité IP',
      icon: Activity,
      iconClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
    },
    {
      to: '/admin/campus-tv',
      label: 'Gestion Campus TV',
      sub: 'Écrans & flash infos',
      icon: Globe,
      iconClass: 'bg-purple-500/12 text-purple-600 dark:text-purple-400',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-12">
      {/* Clean Royal Navy & Gold Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#0F2952] to-[#133463] text-white shadow-lg border border-[#DFA642]/30">
        <ZelligeFrieze height={4} />
        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/40 px-3 py-0.5 text-[10px] font-extrabold text-[#DFA642] uppercase tracking-wider">
              <KhatamStar className="w-3 h-3" />
              <span>Bureau du Jour · Mode Rapide</span>
            </div>

            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCcw className={cn('w-3.5 h-3.5 text-[#DFA642]', isFetching && 'animate-spin')} />
              <span>Actualiser</span>
            </button>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              Bonjour, {firstName}
            </h1>
            <p className="text-xs text-slate-300 capitalize flex items-center gap-1.5 mt-1">
              <Calendar className="w-3.5 h-3.5 text-[#DFA642]" />
              <span>{todayFormatted} · ENCG Fès</span>
            </p>
          </div>

          {/* 4 Compact Live KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <Link
              to="/admin/students"
              className="rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 p-3 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1">
                <Users className="w-3 h-3 text-blue-300" />
                <span>Étudiants</span>
              </p>
              <p className="text-lg font-black text-white tabular-nums mt-0.5">
                {isLoading ? '…' : studentsCount.toLocaleString()}
              </p>
            </Link>

            <Link
              to="/professors"
              className="rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 p-3 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1">
                <GraduationCap className="w-3 h-3 text-emerald-300" />
                <span>Enseignants</span>
              </p>
              <p className="text-lg font-black text-white tabular-nums mt-0.5">
                {isLoading ? '…' : professorsCount.toLocaleString()}
              </p>
            </Link>

            <Link
              to="/admin/guichet"
              className={cn(
                'rounded-xl border p-3 transition-colors',
                pendingRequests.length > 0
                  ? 'bg-amber-500/20 border-amber-400/40'
                  : 'bg-white/8 hover:bg-white/12 border-white/10'
              )}
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1">
                <Stamp className="w-3 h-3 text-[#DFA642]" />
                <span>Guichet</span>
              </p>
              <p className="text-lg font-black text-[#DFA642] tabular-nums mt-0.5">
                {isLoading ? '…' : pendingRequests.length}
              </p>
            </Link>

            <Link
              to="/admin/alerts"
              className={cn(
                'rounded-xl border p-3 transition-colors',
                atRiskCount > 0
                  ? 'bg-rose-500/20 border-rose-400/40'
                  : 'bg-white/8 hover:bg-white/12 border-white/10'
              )}
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1">
                <ShieldAlert className="w-3 h-3 text-rose-300" />
                <span>À Risque</span>
              </p>
              <p className="text-lg font-black text-white tabular-nums mt-0.5">
                {isLoading ? '…' : atRiskCount}
              </p>
            </Link>
          </div>
        </div>
      </div>

      {/* 6 Essential Admin Shortcuts (2x3 Mobile, 3x2 Desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {essentialShortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="relative flex flex-col items-start gap-2 rounded-2xl bg-card border border-border p-3.5 hover:border-[#DFA642]/60 transition-all shadow-sm active:scale-[0.98]"
            >
              {item.badge && (
                <span className="absolute top-3 end-3 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-black">
                  {item.badge}
                </span>
              )}
              <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center', item.iconClass)}>
                <Icon className="w-5 h-5" />
              </span>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-foreground leading-tight">{item.label}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{item.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 1-Click Guichet Approvals */}
      <div className="rounded-2xl bg-card border border-border p-4 sm:p-5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-wider text-foreground flex items-center gap-2">
            <Stamp className="w-4 h-4 text-[#DFA642]" />
            <span>Validations Express ({pendingRequests.length})</span>
          </h2>
          <Link
            to="/admin/guichet"
            className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
          >
            <span>Tout voir</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-muted/60 animate-pulse" />
            ))}
          </div>
        ) : pendingRequests.length === 0 ? (
          <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/20 p-5 text-center space-y-1">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
            <p className="text-xs sm:text-sm font-bold text-foreground">
              Aucune demande en attente au guichet !
            </p>
            <p className="text-[11px] text-muted-foreground">
              Tous les dossiers étudiants et enseignants sont à jour.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingRequests.slice(0, 6).map((req) => {
              const targetType = req.target_type || 'student';
              const requester = req.student_name || req.requester_name || 'Demandeur ENCG';
              const docLabel = req.document_type || req.type || 'Document administratif';
              const isBusy = approveMutation.isPending || rejectMutation.isPending;

              return (
                <div
                  key={`${targetType}-${req.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-foreground truncate">{requester}</p>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {docLabel}
                      {req.date || req.created_at ? ` · ${req.date || req.created_at}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => approveMutation.mutate({ id: req.id, targetType })}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Valider</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => rejectMutation.mutate({ id: req.id, targetType })}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Refuser</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Exam Readiness Strip */}
      {examStats && (
        <Link
          to="/admin/exams"
          className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 hover:border-primary/40 transition-colors shadow-sm"
        >
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-primary">
              <CalendarCheck className="w-3.5 h-3.5 text-[#DFA642]" />
              <span>Examens · {examStats.countdown || 'Planification'}</span>
            </div>
            <p className="text-sm font-extrabold text-foreground truncate mt-0.5">
              {examStats.sessionTitle || 'Sessions d’examens ENCG Fès'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Salles prêtes : {examStats.validRooms ?? 0}/{examStats.totalRooms ?? 0} · Surveillants :{' '}
              {examStats.supervisorCoverage ?? 0}%
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
        </Link>
      )}

      {/* Compact Recent Activity */}
      {recentActivities.length > 0 && (
        <div className="rounded-2xl bg-card border border-border p-4 space-y-2.5 shadow-sm">
          <h2 className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#DFA642]" />
            <span>Dernières Activités</span>
          </h2>
          <div className="divide-y divide-border">
            {recentActivities.map((act, idx) => (
              <div key={act.id || idx} className="py-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground truncate">
                  {act.title || act.description || act.action || 'Action système'}
                </span>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {act.time || act.created_at || ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtle Footer Links */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-xs">
        <Link
          to="/admin/alerts"
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-semibold"
        >
          <BellRing className="w-3.5 h-3.5" />
          <span>Centre des alertes</span>
        </Link>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-primary font-bold hover:underline"
        >
          <span>Cockpit Complet (Graphiques & IA)</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
