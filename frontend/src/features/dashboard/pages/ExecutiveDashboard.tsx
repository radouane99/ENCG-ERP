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
import { ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

const trendData = [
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
      <div className="erp-page-banner !border-t-0 overflow-hidden">
        <ZelligeFrieze height={5} />
        <div className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-white erp-page-title">Direction / Tableau de Bord Exécutif</h1>
            <p className="text-blue-100/80 mt-1 text-sm">Vue d'ensemble stratégique de l'ENCG Fès — USMBA.</p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-white/12 hover:bg-white/20 text-white border border-white/20 rounded-xl font-medium transition-colors cursor-pointer">
            <Building2 className="w-4 h-4 text-[#DFA642]" /> Rapport Mensuel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="erp-page-banner p-6 text-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-white/75 text-xs font-bold uppercase tracking-widest mb-1">Total Étudiants</p>
              <h3 className="text-4xl font-bold text-white">{kpis.total_students || 0}</h3>
            </div>
            <Users className="w-8 h-8 text-white/30" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest mb-1">Corps Professoral</p>
              <h3 className="text-3xl font-bold text-foreground">{kpis.total_professors || 0}</h3>
            </div>
            <div className="p-3 bg-primary/10 rounded-2xl">
              <GraduationCap className="w-6 h-6 text-primary" />
            </div>
          </div>
          <p className="mt-4 text-sm font-medium text-primary">Global</p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest mb-1">Taux de Réussite</p>
              <h3 className="text-3xl font-bold text-foreground">{kpis.success_rate || 0}%</h3>
            </div>
            <div className="p-3 bg-emerald-500/10 rounded-2xl">
              <Percent className="w-6 h-6 text-emerald-500" />
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest mb-1">Taux d'Abandon</p>
              <h3 className="text-3xl font-bold text-foreground">{kpis.dropout_rate || 0}%</h3>
            </div>
            <div className="p-3 bg-amber-500/10 rounded-2xl">
              <AlertTriangle className="w-6 h-6 text-amber-500" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-lg text-foreground">Évolution de l'Insertion</h3>
              <p className="text-xs text-muted-foreground">Taux de diplômés en poste après 6 mois</p>
            </div>
            <BarChart3 className="w-5 h-5 text-muted-foreground" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A31F24" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#A31F24" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)' }} />
                <YAxis domain={[70, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)' }} />
                <RechartsTooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Area type="monotone" dataKey="rate" stroke="#A31F24" strokeWidth={3} fillOpacity={1} fill="url(#colorRate)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-foreground">
              <Wallet className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-lg">Finances & Vacations</h3>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Budget Utilisé</span>
                  <span className="font-bold text-foreground">{Math.round(kpis.budget_used_percent || 0)}%</span>
                </div>
                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${kpis.budget_used_percent || 0}%` }} />
                </div>
              </div>

              <div className="p-4 bg-muted/50 rounded-2xl border border-border/50">
                <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold mb-1">Coût des Vacations</p>
                <p className="text-2xl font-bold text-foreground">{Number(finances.budget_consomme || 0).toLocaleString('fr-MA')} <span className="text-sm font-medium text-muted-foreground">MAD</span></p>
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-lg text-foreground mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-600" />
              Répartition Étudiants
            </h3>
            <div className="space-y-3">
              {topFilieres.map((f: any, i: number) => (
                <div key={i} className="flex justify-between items-center text-sm p-2.5 rounded-xl bg-muted/50 border border-border/50">
                  <span className="font-medium text-foreground">{f.name}</span>
                  <span className="font-bold text-primary">{f.count}</span>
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
