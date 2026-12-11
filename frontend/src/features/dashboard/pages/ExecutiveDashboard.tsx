import { useQuery } from '@tanstack/react-query';
import {
  Building2, Users, GraduationCap, Percent,
  Wallet, BarChart3, AlertTriangle
} from 'lucide-react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, AreaChart, Area
} from 'recharts';
import api from '@/shared/lib/api';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

const fallbackTrendData = [
  { year: '2020', rate: 85 },
  { year: '2021', rate: 86.5 },
  { year: '2022', rate: 89 },
  { year: '2023', rate: 93 },
  { year: '2024', rate: 96.4 },
];

export default function ExecutiveDashboard() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['executive-stats'],
    queryFn: () => api.get('/dashboard/executive/stats').then(res => res.data.data),
  });

  const { data: alumniStats } = useQuery({
    queryKey: ['executive-alumni-stats'],
    queryFn: async () => {
      try {
        const res = await api.get('/alumni/dashboard-stats');
        return res.data?.data ?? res.data ?? null;
      } catch {
        return null;
      }
    },
    staleTime: 60000,
  });

  const trendData = Array.isArray(alumniStats?.insertion_trend) && alumniStats.insertion_trend.length > 0
    ? alumniStats.insertion_trend
    : Array.isArray(stats?.charts?.insertion_trend) && stats.charts.insertion_trend.length > 0
    ? stats.charts.insertion_trend
    : fallbackTrendData;

  if (isLoading || !stats) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const kpis = stats.kpis || {};
  const charts = stats.charts || {};
  const finances = charts.finances || { budget_consomme: 0, budget_used_percent: 0 };
  const topFilieres = charts.students_by_filiere || [];

  return (
    <div className="space-y-6">
      <div className="erp-page-banner !border-t-0 overflow-hidden relative">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />
        <div className="relative z-10 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.09em] bg-white/10 text-[#DFA642] border border-white/15">
              <KhatamStar size={11} className="text-[#DFA642]" />
              Direction Générale · ENCG Fès
            </div>
            <h1 className="text-white erp-page-title">Tableau de Bord Exécutif</h1>
            <p className="text-white/75 text-xs sm:text-sm">Vue d'ensemble stratégique de l'ENCG Fès — Université Sidi Mohamed Ben Abdellah.</p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0">
            <Building2 className="w-4 h-4" /> Rapport Mensuel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="erp-page-banner !border-t-0 rounded-xl p-6 text-white relative overflow-hidden">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-white/75 text-[11px] font-semibold uppercase tracking-[0.08em] mb-1">Total Étudiants</p>
              <h3 className="text-3xl font-bold text-white tabular-nums">{kpis.total_students || 0}</h3>
            </div>
            <Users className="w-7 h-7 text-[#DFA642]/80" />
          </div>
        </div>

        <div className="bg-card erp-surface border border-border border-t-[3px] border-t-[#133A72] rounded-xl p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.08em] mb-1">Corps Professoral</p>
              <h3 className="text-3xl font-bold text-foreground tabular-nums">{kpis.total_professors || 0}</h3>
            </div>
            <div className="p-2.5 bg-primary/10 rounded-lg">
              <GraduationCap className="w-5 h-5 text-primary" />
            </div>
          </div>
          <p className="mt-3 text-xs font-semibold text-primary">Permanents & Vacataires</p>
        </div>

        <div className="bg-card erp-surface border border-border border-t-[3px] border-t-[#2A7B76] rounded-xl p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.08em] mb-1">Taux de Réussite</p>
              <h3 className="text-3xl font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums">{kpis.success_rate || 0}%</h3>
            </div>
            <div className="p-2.5 bg-[#2A7B76]/12 rounded-lg">
              <Percent className="w-5 h-5 text-[#2A7B76]" />
            </div>
          </div>
        </div>

        <div className="bg-card erp-surface border border-border border-t-[3px] border-t-[#C88A1B] rounded-xl p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.08em] mb-1">Taux d'Abandon</p>
              <h3 className="text-3xl font-bold text-[#9A670E] dark:text-[#DFA642] tabular-nums">{kpis.dropout_rate || 0}%</h3>
            </div>
            <div className="p-2.5 bg-[#C88A1B]/12 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-[#C88A1B]" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card erp-surface border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6 pb-3.5 border-b border-border/80">
            <div>
              <h3
                className="font-bold text-base sm:text-lg text-foreground"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                Évolution de l'Insertion
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">Taux de diplômés en poste après 6 mois</p>
            </div>
            <BarChart3 className="w-5 h-5 text-primary" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#133A72" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#133A72" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)' }} />
                <YAxis domain={[70, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)' }} />
                <RechartsTooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)' }}
                />
                <Area type="monotone" dataKey="rate" stroke="#133A72" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRate)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-card erp-surface border border-border rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4 text-foreground pb-3 border-b border-border/80">
              <Wallet className="w-4 h-4 text-[#2A7B76]" />
              <h3
                className="font-bold text-base"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                Finances & Vacations
              </h3>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs sm:text-sm mb-1.5">
                  <span className="text-muted-foreground">Budget Utilisé</span>
                  <span className="font-bold text-foreground tabular-nums">{Math.round(kpis.budget_used_percent || 0)}%</span>
                </div>
                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-[#2A7B76] rounded-full" style={{ width: `${kpis.budget_used_percent || 0}%` }} />
                </div>
              </div>

              <div className="p-4 bg-muted/40 rounded-xl border border-border">
                <p className="text-[10.5px] text-muted-foreground uppercase tracking-[0.08em] font-semibold mb-1">Coût des Vacations</p>
                <p className="text-2xl font-bold text-foreground tabular-nums">{Number(finances.budget_consomme || 0).toLocaleString('fr-MA')} <span className="text-sm font-medium text-muted-foreground">MAD</span></p>
              </div>
            </div>
          </div>

          <div className="bg-card erp-surface border border-border rounded-2xl p-6">
            <h3
              className="font-bold text-base text-foreground mb-4 pb-3 border-b border-border/80 flex items-center gap-2"
              style={{ fontFamily: 'var(--font-academic)' }}
            >
              <Users className="w-4 h-4 text-[#C88A1B]" />
              Répartition Étudiants
            </h3>
            <div className="space-y-2.5">
              {topFilieres.map((f: any, i: number) => (
                <div key={i} className="flex justify-between items-center text-xs sm:text-sm p-2.5 rounded-lg bg-muted/40 border border-border">
                  <span className="font-medium text-foreground">{f.name}</span>
                  <span className="font-bold text-primary tabular-nums">{f.count}</span>
                </div>
              ))}
              {topFilieres.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-2">Aucune donnée</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
