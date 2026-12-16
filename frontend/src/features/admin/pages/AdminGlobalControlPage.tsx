import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  Laptop,
  LogOut,
  MapPin,
  Megaphone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  UserCheck,
  UserX,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import api from '@shared/lib/api';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import GlobalSystemSecurityPanel from '../components/GlobalSystemSecurityPanel';

interface SessionUser {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  suspension_reason?: string | null;
  roles: string[];
}

interface VisitSessionRow {
  id: number;
  session_key: string;
  is_online: boolean;
  user: SessionUser | null;
  ip_address: string;
  country_city?: string;
  is_ip_blocked: boolean;
  browser_os: string;
  device_type: 'desktop' | 'mobile' | 'tablet' | 'apk';
  current_path: string;
  page_views: number;
  duration_seconds: number;
  started_at: string | null;
  last_seen_at: string | null;
}

interface FailedLoginRow {
  id: number;
  identifier: string;
  ip_address: string;
  country_city: string;
  is_ip_blocked: boolean;
  browser_os: string;
  created_at: string | null;
}

interface BruteForceAlertRow {
  ip_address: string;
  attempts: number;
  country_city: string;
  is_ip_blocked: boolean;
  last_attempt: string;
}

interface SuspendedUserRow {
  id: number;
  name: string;
  email: string;
  roles: string[];
  suspension_reason: string;
  last_login_ip: string | null;
  updated_at: string | null;
}

interface BlockedIpRow {
  id: number;
  ip_address: string;
  reason: string;
  blocked_by: string;
  expires_at: string | null;
  created_at: string | null;
}

interface GlobalControlOverview {
  kpis: {
    online_now: number;
    visits_today: number;
    unique_ips_today: number;
    page_views_24h: number;
    avg_duration_seconds: number;
    suspended_users: number;
    blocked_ips: number;
  };
  hourly_traffic: Array<{
    hour: string;
    visits: number;
    page_views: number;
    unique_ips: number;
  }>;
  devices: {
    desktop: number;
    mobile: number;
    tablet: number;
    apk: number;
  };
  top_pages: Array<{
    path: string;
    views: number;
    sessions: number;
    avg_duration: number;
  }>;
  sessions: VisitSessionRow[];
  suspended_users: SuspendedUserRow[];
  blocked_ips: BlockedIpRow[];
  failed_logins?: FailedLoginRow[];
  brute_force_alerts?: BruteForceAlertRow[];
  maintenance?: {
    active: boolean;
    message: string;
    eta?: string;
    updated_by?: string | null;
    updated_at?: string | null;
  };
  broadcast?: {
    active: boolean;
    level: 'info' | 'warning' | 'urgent';
    message: string;
    updated_by?: string | null;
    updated_at?: string | null;
  };
  admin_current_ip: string;
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  if (s < 60) return `${s}s`;
  const mins = Math.floor(s / 60);
  const remS = s % 60;
  if (mins < 60) return `${mins}m ${remS}s`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  return `${hrs}h ${remM}m`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function AdminGlobalControlPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'live' | 'alerts' | 'broadcast' | 'suspended' | 'firewall'>('live');
  const [search, setSearch] = useState('');
  const [onlyOnline, setOnlyOnline] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Broadcast & Maintenance form states
  const [broadcastLevel, setBroadcastLevel] = useState<'info' | 'warning' | 'urgent'>('warning');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [maintenanceMsg, setMaintenanceMsg] = useState(
    'Maintenance technique en cours. La plateforme ENCG Fès revient dans quelques minutes.'
  );
  const [maintenanceEta, setMaintenanceEta] = useState('15 minutes');

  // Suspend user modal state
  const [suspendTarget, setSuspendTarget] = useState<SessionUser | null>(null);
  const [suspendReason, setSuspendReason] = useState(
    'Activité suspecte détectée sur votre compte. Veuillez contacter l’administration de l’ENCG Fès.'
  );

  // Manual IP block form state
  const [newBlockIp, setNewBlockIp] = useState('');
  const [newBlockReason, setNewBlockReason] = useState(
    'Activité suspecte détectée depuis cette adresse IP.'
  );
  const [newBlockHours, setNewBlockHours] = useState('');

  const { data, isLoading, isFetching, refetch } = useQuery<GlobalControlOverview>({
    queryKey: ['admin-global-control', search, onlyOnline],
    queryFn: async () => {
      const res = await api.get('/admin/global-control/overview', {
        params: {
          search: search.trim() || undefined,
          only_online: onlyOnline ? 1 : undefined,
        },
      });
      return res.data?.data;
    },
    refetchInterval: autoRefresh ? 15_000 : false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-global-control'] });
  };

  const suspendMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: number; reason: string }) => {
      const res = await api.post(`/admin/global-control/users/${userId}/suspend`, { reason });
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Compte suspendu et sessions révoquées.');
      setSuspendTarget(null);
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible de suspendre ce compte.');
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await api.post(`/admin/global-control/users/${userId}/reactivate`);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Compte réactivé.');
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erreur lors de la réactivation.');
    },
  });

  const forceLogoutMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await api.post(`/admin/global-control/users/${userId}/force-logout`);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Sessions révoquées.');
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erreur lors de la déconnexion forcée.');
    },
  });

  const blockIpMutation = useMutation({
    mutationFn: async (payload: { ip_address: string; reason: string; hours?: number }) => {
      const res = await api.post('/admin/global-control/ips/block', payload);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Adresse IP bloquée.');
      setNewBlockIp('');
      setNewBlockHours('');
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible de bloquer cette adresse IP.');
    },
  });

  const unblockIpMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await api.delete(`/admin/global-control/ips/${id}`);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Adresse IP débloquée.');
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erreur lors du déblocage.');
    },
  });

  const broadcastMutation = useMutation({
    mutationFn: async (payload: { active: boolean; level: 'info' | 'warning' | 'urgent'; message: string }) => {
      const res = await api.post('/admin/global-control/broadcast', payload);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Annonce mise à jour.');
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erreur lors de la diffusion.');
    },
  });

  const maintenanceMutation = useMutation({
    mutationFn: async (payload: { active: boolean; message: string; eta: string }) => {
      const res = await api.post('/admin/global-control/maintenance', payload);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Mode maintenance mis à jour.');
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erreur lors du changement de mode.');
    },
  });

  const handleExportCsv = async () => {
    try {
      setExportingCsv(true);
      const res = await api.get('/admin/global-control/export-csv', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ENCG_Fes_Audit_Trafic_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('Journal d’audit trafic exporté en CSV (Excel) !');
    } catch {
      toast.error('Impossible d’exporter le fichier CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const totalDeviceSessions = useMemo(() => {
    const d = data?.devices;
    if (!d) return 1;
    return Math.max(1, d.desktop + d.mobile + d.tablet + d.apk);
  }, [data?.devices]);

  const kpis = data?.kpis;

  const handleManualBlockIp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockIp.trim()) {
      toast.error('Veuillez saisir une adresse IP valide.');
      return;
    }
    blockIpMutation.mutate({
      ip_address: newBlockIp.trim(),
      reason: newBlockReason.trim(),
      hours: newBlockHours ? Number(newBlockHours) : undefined,
    });
  };

  const renderDeviceBadge = (type: VisitSessionRow['device_type']) => {
    switch (type) {
      case 'apk':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 border border-amber-500/30">
            <Smartphone className="h-3 w-3" /> APK Android
          </span>
        );
      case 'mobile':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
            <Smartphone className="h-3 w-3" /> Mobile Web
          </span>
        );
      case 'tablet':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
            <Tablet className="h-3 w-3" /> Tablette
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300">
            <Laptop className="h-3 w-3" /> Ordinateur
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Executive Royal Navy Zellige Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#0F2952] to-[#133463] text-white shadow-xl border border-[#DFA642]/30">
        <ZelligeFrieze height={5} />
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/40 px-3 py-0.5 text-[11px] font-extrabold text-[#DFA642] uppercase tracking-wider">
              <KhatamStar className="h-3 w-3" />
              <span>SOC &amp; Analytics · ENCG Fès</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              Centre de Contrôle Global — Trafic, Présence &amp; Sécurité
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Suivi temps réel des utilisateurs actifs, adresses IP, temps passé, pages consultées et révocation immédiate d’accès en 1 clic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {data?.admin_current_ip && (
              <span className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-mono text-slate-200">
                Votre IP : <strong className="text-[#DFA642]">{data.admin_current_ip}</strong>
              </span>
            )}
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer',
                autoRefresh
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : 'bg-white/10 border-white/20 text-slate-300'
              )}
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                )}
              />
              <span>{autoRefresh ? 'Live 15s ON' : 'Live OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={exportingCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/20 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5 text-[#DFA642]" />
              <span>{exportingCsv ? 'Export…' : 'Export CSV'}</span>
            </button>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DFA642] px-4 py-2 text-xs font-black text-[#0B1F3F] hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
              <span>Actualiser</span>
            </button>
          </div>
        </div>
      </div>

      {/* Automatic Brute-Force Attack Red Alert Banner */}
      {(data?.brute_force_alerts || []).length > 0 && (
        <div className="rounded-2xl border-2 border-rose-500/60 bg-rose-500/10 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-black text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-5 w-5 animate-pulse shrink-0" />
            <span>
              ALERTE ANTI-BRUTE-FORCE : {(data?.brute_force_alerts || []).length} adresse(s) IP suspecte(s) (≥ 5 échecs de connexion en 15 min)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(data?.brute_force_alerts || []).map((alert) => (
              <div
                key={alert.ip_address}
                className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-card px-3 py-2 text-xs shadow-xs"
              >
                <span className="font-mono font-black text-rose-600 dark:text-rose-400">
                  {alert.ip_address}
                </span>
                <span className="text-muted-foreground">({alert.country_city})</span>
                <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {alert.attempts} essais
                </span>
                {!alert.is_ip_blocked && alert.ip_address !== data?.admin_current_ip && (
                  <button
                    type="button"
                    onClick={() =>
                      blockIpMutation.mutate({
                        ip_address: alert.ip_address,
                        reason: `Tentative d'intrusion brute-force détectée (${alert.attempts} échecs).`,
                      })
                    }
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Bloquer IP
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6 Live KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="rounded-2xl border border-emerald-500/25 bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>En ligne (3 min)</span>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {kpis?.online_now ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Utilisateurs actifs</div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Visites (Aujourd’hui)</span>
            <Activity className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">{kpis?.visits_today ?? 0}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {kpis?.page_views_24h ?? 0} pages vues (24h)
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>IPs Uniques</span>
            <Globe className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {kpis?.unique_ips_today ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Aujourd’hui</div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Temps Moyen</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {formatDuration(kpis?.avg_duration_seconds ?? 0)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Durée par session</div>
        </div>

        <div className="rounded-2xl border border-rose-500/20 bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>Comptes Suspendus</span>
            <UserX className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-600 dark:text-rose-400">
            {kpis?.suspended_users ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Accès révoqué</div>
        </div>

        <div className="rounded-2xl border border-rose-500/20 bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>IPs Bloquées</span>
            <ShieldBan className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-600 dark:text-rose-400">
            {kpis?.blocked_ips ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Pare-feu actif</div>
        </div>
      </div>

      {/* Google Analytics-Style Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 24h Hourly Traffic AreaChart */}
        <div className="lg:col-span-8 rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-extrabold text-foreground">
                Trafic Horaire en Direct (Dernières 24h)
              </h2>
              <p className="text-xs text-muted-foreground">
                Sessions actives, pages vues et adresses IP uniques heure par heure
              </p>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.hourly_traffic || []}>
                <defs>
                  <linearGradient id="encgVisitsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0c2340" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0c2340" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="encgViewsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#DFA642" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#DFA642" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="page_views"
                  name="Pages vues"
                  stroke="#DFA642"
                  strokeWidth={2}
                  fill="url(#encgViewsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="visits"
                  name="Sessions"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="url(#encgVisitsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Devices + Top Pages */}
        <div className="lg:col-span-4 rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold text-foreground mb-3">
              Répartition des Appareils (7 jours)
            </h2>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Ordinateur (Web)', count: data?.devices.desktop ?? 0, color: 'bg-blue-600' },
                { label: 'Smartphone (Web)', count: data?.devices.mobile ?? 0, color: 'bg-emerald-500' },
                { label: 'App Android (.APK)', count: data?.devices.apk ?? 0, color: 'bg-amber-500' },
                { label: 'Tablette', count: data?.devices.tablet ?? 0, color: 'bg-indigo-500' },
              ].map((row) => {
                const pct = Math.round((row.count / totalDeviceSessions) * 100);
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>{row.label}</span>
                      <span className="text-muted-foreground">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div className={cn('h-full rounded-full', row.color)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground mb-2">
              Pages les plus visitées
            </h3>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {(data?.top_pages || []).slice(0, 6).map((p) => (
                <div key={p.path} className="flex items-center justify-between text-xs gap-2">
                  <span className="font-mono text-[11px] truncate text-foreground">{p.path}</span>
                  <span className="shrink-0 font-bold text-primary">{p.views} vues</span>
                </div>
              ))}
              {(!data?.top_pages || data.top_pages.length === 0) && (
                <p className="text-xs text-muted-foreground">En attente de trafic…</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('live')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'live'
              ? 'bg-[#0c2340] text-amber-300 shadow'
              : 'bg-muted/60 text-muted-foreground hover:text-foreground'
          )}
        >
          <Users className="h-4 w-4" />
          <span>Présence &amp; Sessions ({data?.sessions.length ?? 0})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'alerts'
              ? 'bg-amber-500 text-[#0B1F3F] shadow'
              : 'bg-muted/60 text-muted-foreground hover:text-foreground'
          )}
        >
          <AlertTriangle className="h-4 w-4" />
          <span>Alertes Sécurité ({data?.failed_logins?.length ?? 0})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('broadcast')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'broadcast'
              ? 'bg-[#0c2340] text-amber-300 shadow'
              : 'bg-muted/60 text-muted-foreground hover:text-foreground'
          )}
        >
          <Megaphone className="h-4 w-4" />
          <span>
            Broadcast &amp; Maintenance
            {data?.maintenance?.active ? ' (ACTIF)' : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('suspended')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'suspended'
              ? 'bg-rose-600 text-white shadow'
              : 'bg-muted/60 text-muted-foreground hover:text-foreground'
          )}
        >
          <UserX className="h-4 w-4" />
          <span>Comptes Suspendus ({data?.suspended_users.length ?? 0})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('firewall')}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
            activeTab === 'firewall'
              ? 'bg-rose-600 text-white shadow'
              : 'bg-muted/60 text-muted-foreground hover:text-foreground'
          )}
        >
          <ShieldBan className="h-4 w-4" />
          <span>Pare-feu IPs Bloquées ({data?.blocked_ips.length ?? 0})</span>
        </button>
      </div>

      {/* TAB 1: Live Presence & Session Traceability */}
      {activeTab === 'live' && (
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher par nom, email, adresse IP ou page…"
                className="w-full rounded-xl border border-border bg-background ps-9 pe-3 py-2 text-xs focus:border-primary focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOnline}
                onChange={(e) => setOnlyOnline(e.target.checked)}
                className="rounded border-border"
              />
              <span>Afficher uniquement les utilisateurs en ligne maintenant</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-start">Statut &amp; Utilisateur</th>
                  <th className="px-4 py-3 text-start">IP &amp; Appareil</th>
                  <th className="px-4 py-3 text-start">Page actuelle</th>
                  <th className="px-4 py-3 text-start">Temps passé &amp; Horaires</th>
                  <th className="px-4 py-3 text-end">Contrôle d’accès</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      Chargement des sessions en direct…
                    </td>
                  </tr>
                )}
                {!isLoading && (data?.sessions || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      Aucune session trouvée pour ce filtre.
                    </td>
                  </tr>
                )}
                {(data?.sessions || []).map((s) => (
                  <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={cn(
                            'mt-1 h-2.5 w-2.5 rounded-full shrink-0',
                            s.is_online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                          )}
                          title={s.is_online ? 'En ligne maintenant' : 'Inactif'}
                        />
                        <div className="min-w-0">
                          {s.user ? (
                            <>
                              <div className="font-bold text-foreground flex items-center gap-1.5 flex-wrap">
                                <span>{s.user.name}</span>
                                {!s.user.is_active && (
                                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-600">
                                    SUSPENDU
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-muted-foreground">{s.user.email}</div>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {s.user.roles.map((r) => (
                                  <span
                                    key={r}
                                    className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary uppercase"
                                  >
                                    {r}
                                  </span>
                                ))}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-bold text-muted-foreground">Visiteur Public</div>
                              <div className="text-[11px] text-muted-foreground">Non connecté</div>
                            </>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-foreground flex items-center gap-1.5 flex-wrap">
                        <span>{s.ip_address}</span>
                        {s.country_city && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-sans font-semibold text-muted-foreground">
                            <MapPin className="h-2.5 w-2.5 text-amber-500" />
                            {s.country_city}
                          </span>
                        )}
                        {s.is_ip_blocked && (
                          <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                            BLOQUÉE
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        {renderDeviceBadge(s.device_type)}
                        <span className="text-[11px] text-muted-foreground">{s.browser_os}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] font-semibold text-foreground max-w-[220px] truncate">
                        {s.current_path}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {s.page_views} page(s) consultée(s)
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-bold text-foreground">
                        ⏱ {formatDuration(s.duration_seconds)}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        Entrée : {formatDateTime(s.started_at)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Vu : {formatDateTime(s.last_seen_at)}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-end">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {s.user && s.user.is_active && (
                          <>
                            <button
                              type="button"
                              onClick={() => forceLogoutMutation.mutate(s.user!.id)}
                              title="Déconnecter cet utilisateur de tous ses appareils"
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-[11px] font-bold text-foreground hover:bg-muted cursor-pointer"
                            >
                              <LogOut className="h-3 w-3" />
                              <span>Déconnecter</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSuspendTarget(s.user)}
                              title="Suspendre immédiatement le compte et afficher 'Contacter l'administration'"
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                            >
                              <Ban className="h-3 w-3" />
                              <span>Suspendre</span>
                            </button>
                          </>
                        )}
                        {s.user && !s.user.is_active && (
                          <button
                            type="button"
                            onClick={() => reactivateMutation.mutate(s.user!.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <UserCheck className="h-3 w-3" />
                            <span>Réactiver</span>
                          </button>
                        )}
                        {!s.is_ip_blocked && s.ip_address !== data?.admin_current_ip && (
                          <button
                            type="button"
                            onClick={() =>
                              blockIpMutation.mutate({
                                ip_address: s.ip_address,
                                reason: 'Activité suspecte détectée par le contrôle global.',
                              })
                            }
                            title="Bloquer cette adresse IP"
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <ShieldBan className="h-3 w-3" />
                            <span>Bloquer IP</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Failed Logins & Security Alerts */}
      {activeTab === 'alerts' && (
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-extrabold">
                Journal des Tentatives de Connexion Échouées (Anti-Intrusion)
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">80 dernières tentatives</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-start">Identifiant essayé</th>
                  <th className="px-4 py-3 text-start">Adresse IP &amp; Localisation</th>
                  <th className="px-4 py-3 text-start">Appareil</th>
                  <th className="px-4 py-3 text-start">Date &amp; Heure</th>
                  <th className="px-4 py-3 text-end">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(data?.failed_logins || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      Aucune tentative de connexion échouée enregistrée.
                    </td>
                  </tr>
                ) : (
                  (data?.failed_logins || []).map((f) => (
                    <tr key={f.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-bold text-foreground">{f.identifier}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold">{f.ip_address}</span>
                          <span className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            <MapPin className="h-2.5 w-2.5 text-amber-500" />
                            {f.country_city}
                          </span>
                          {f.is_ip_blocked && (
                            <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                              BLOQUÉE
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{f.browser_os}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDateTime(f.created_at)}</td>
                      <td className="px-4 py-3 text-end">
                        {!f.is_ip_blocked && f.ip_address !== data?.admin_current_ip && (
                          <button
                            type="button"
                            onClick={() =>
                              blockIpMutation.mutate({
                                ip_address: f.ip_address,
                                reason: `Tentatives de connexion suspectes sur ${f.identifier}.`,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            <ShieldBan className="h-3 w-3" />
                            <span>Bloquer IP</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Live Broadcast Banner & Maintenance Mode */}
      {activeTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Broadcast Banner Control */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-amber-500" />
                <div>
                  <h2 className="text-sm font-extrabold">Bannière d’Annonce en Direct</h2>
                  <p className="text-xs text-muted-foreground">
                    Diffusée instantanément sur Web, Android APK et /campus-tv
                  </p>
                </div>
              </div>
              {data?.broadcast?.active && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-black text-emerald-600 uppercase">
                  ACTIVE
                </span>
              )}
            </div>

            {data?.broadcast?.active && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs">
                <div className="font-bold text-amber-900 dark:text-amber-200">
                  Annonce actuellement affichée :
                </div>
                <p className="mt-1 text-foreground">{data.broadcast.message}</p>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Niveau d’urgence</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'info', label: 'Info (Bleu)' },
                      { id: 'warning', label: 'Alerte (Ambre)' },
                      { id: 'urgent', label: 'Urgent (Rouge)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBroadcastLevel(opt.id)}
                      className={cn(
                        'rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-colors',
                        broadcastLevel === opt.id
                          ? 'bg-[#0c2340] text-amber-300 border-[#0c2340]'
                          : 'bg-background text-foreground border-border hover:bg-muted'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Message à diffuser</label>
                <textarea
                  rows={3}
                  value={broadcastMsg}
                  onChange={(e) => setBroadcastMsg(e.target.value)}
                  placeholder="Ex. ⚠️ Changement de salle : Examen S5 déplacé à l’Amphithéâtre B à 14h30."
                  className="w-full rounded-xl border border-border bg-background p-3 text-xs focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={broadcastMutation.isPending || !broadcastMsg.trim()}
                  onClick={() =>
                    broadcastMutation.mutate({
                      active: true,
                      level: broadcastLevel,
                      message: broadcastMsg.trim(),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c2340] px-4 py-2 text-xs font-bold text-amber-300 hover:bg-[#13325b] cursor-pointer disabled:opacity-50"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>Diffuser en direct</span>
                </button>
                {data?.broadcast?.active && (
                  <button
                    type="button"
                    onClick={() =>
                      broadcastMutation.mutate({
                        active: false,
                        level: 'info',
                        message: '',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted px-4 py-2 text-xs font-bold text-foreground hover:bg-muted/80 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Arrêter la diffusion</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Maintenance Mode Control */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="h-5 w-5 text-rose-500" />
                <div>
                  <h2 className="text-sm font-extrabold">Mode Maintenance ENCG Fès</h2>
                  <p className="text-xs text-muted-foreground">
                    Les utilisateurs voient un écran Zellige de maintenance ; les Admins restent connectés.
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  'rounded-full px-2.5 py-1 text-[10px] font-black uppercase',
                  data?.maintenance?.active
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-500/15 text-emerald-600'
                )}
              >
                {data?.maintenance?.active ? 'MAINTENANCE ON' : 'EN LIGNE'}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Message de maintenance</label>
                <textarea
                  rows={3}
                  value={maintenanceMsg}
                  onChange={(e) => setMaintenanceMsg(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-3 text-xs focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Durée estimée (affichée aux utilisateurs)</label>
                <input
                  type="text"
                  value={maintenanceEta}
                  onChange={(e) => setMaintenanceEta(e.target.value)}
                  placeholder="Ex. 15 minutes / Retour à 18h00"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs focus:border-primary focus:outline-none"
                />
              </div>

              <div className="pt-1">
                {data?.maintenance?.active ? (
                  <button
                    type="button"
                    disabled={maintenanceMutation.isPending}
                    onClick={() =>
                      maintenanceMutation.mutate({
                        active: false,
                        message: maintenanceMsg,
                        eta: maintenanceEta,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Désactiver la Maintenance (Rétablir l’accès)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={maintenanceMutation.isPending}
                    onClick={() =>
                      maintenanceMutation.mutate({
                        active: true,
                        message: maintenanceMsg,
                        eta: maintenanceEta,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <Wrench className="h-4 w-4" />
                    <span>Activer le Mode Maintenance ENCG</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Suspended Accounts */}
      {activeTab === 'suspended' && (
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="p-4 border-b border-border flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-500" />
            <h2 className="text-sm font-extrabold">
              Comptes Suspendus (Message affiché : « Contacter l’administration »)
            </h2>
          </div>
          <div className="divide-y divide-border">
            {(data?.suspended_users || []).length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <CheckCircle2 className="h-7 w-7 text-emerald-500" />
                <span>Aucun compte suspendu actuellement.</span>
              </div>
            ) : (
              (data?.suspended_users || []).map((u) => (
                <div
                  key={u.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-foreground">{u.name}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-300 font-medium">
                      Motif : {u.suspension_reason}
                    </p>
                    <div className="text-[11px] text-muted-foreground mt-1">
                      Dernière IP : {u.last_login_ip || '—'} · Mis à jour : {formatDateTime(u.updated_at)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => reactivateMutation.mutate(u.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer shrink-0"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Réactiver l’accès</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: IP Firewall */}
      {activeTab === 'firewall' && (
        <div className="space-y-4">
          <form
            onSubmit={handleManualBlockIp}
            className="rounded-2xl border border-border bg-card p-5 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-3">
              <label className="block text-xs font-bold mb-1">Adresse IP à bloquer *</label>
              <input
                type="text"
                value={newBlockIp}
                onChange={(e) => setNewBlockIp(e.target.value)}
                placeholder="Ex. 196.200.12.45"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="md:col-span-5">
              <label className="block text-xs font-bold mb-1">Message affiché à l’utilisateur</label>
              <input
                type="text"
                value={newBlockReason}
                onChange={(e) => setNewBlockReason(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold mb-1">Durée (heures, opt.)</label>
              <input
                type="number"
                min={1}
                value={newBlockHours}
                onChange={(e) => setNewBlockHours(e.target.value)}
                placeholder="Permanent"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={blockIpMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                <ShieldBan className="h-4 w-4" />
                <span>Bloquer IP</span>
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="divide-y divide-border">
              {(data?.blocked_ips || []).length === 0 ? (
                <div className="p-10 text-center text-xs text-muted-foreground">
                  Aucune adresse IP bloquée actuellement.
                </div>
              ) : (
                (data?.blocked_ips || []).map((b) => (
                  <div
                    key={b.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono font-black text-sm text-rose-600 dark:text-rose-400">
                        {b.ip_address}
                      </div>
                      <p className="text-xs text-foreground mt-0.5">{b.reason}</p>
                      <div className="text-[11px] text-muted-foreground mt-1">
                        Bloqué par {b.blocked_by} · Le {formatDateTime(b.created_at)}
                        {b.expires_at ? ` · Expire le ${formatDateTime(b.expires_at)}` : ' · Permanent'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => unblockIpMutation.mutate(b.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Débloquer IP</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Live Infrastructure Health, DB Backups, Admin 2FA Policy & CNDP 09-08 PDF Report */}
      <GlobalSystemSecurityPanel />

      {/* Suspend User Confirmation Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between bg-rose-600 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2 font-extrabold text-sm">
                <Ban className="h-4 w-4" />
                <span>Suspendre l’accès immédiatement</span>
              </div>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-muted/60 p-3 text-xs">
                <div className="font-bold text-foreground">{suspendTarget.name}</div>
                <div className="text-muted-foreground">{suspendTarget.email}</div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  Message affiché à l’utilisateur (ex. contacter l’administration) :
                </label>
                <textarea
                  rows={3}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-3 text-xs focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={suspendMutation.isPending}
                  onClick={() =>
                    suspendMutation.mutate({
                      userId: suspendTarget.id,
                      reason: suspendReason,
                    })
                  }
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer disabled:opacity-60"
                >
                  {suspendMutation.isPending ? 'Suspension…' : 'Confirmer & Révoquer l’accès'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
