import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  HardDrive,
  KeyRound,
  RefreshCw,
  Server,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@shared/lib/api';
import { cn } from '@shared/lib/utils';
import { openAuthenticatedUrl } from '@shared/lib/documentAccess';

interface SystemHealthPayload {
  database: { status: string; driver: string; latency_ms: number; size_mb: number | null };
  cache: { status: string; driver: string; latency_ms: number };
  disk: { free_gb: number; total_gb: number; used_pct: number };
  security: {
    app_debug: boolean;
    app_env: string;
    sanctum_expiration_minutes: number;
    admin_total: number;
    admin_2fa_enabled: number;
    admin_2fa_required: number;
    all_admins_enforced: boolean;
  };
  backups: Array<{ filename: string; size_kb: number; created_at: string }>;
}

/**
 * Infrastructure Health, On-Demand DB Backups, Admin 2FA Policy Toggle & CNDP 09-08 PDF Report.
 */
export default function GlobalSystemSecurityPanel() {
  const queryClient = useQueryClient();

  const { data, isLoading, isFetching, refetch } = useQuery<SystemHealthPayload>({
    queryKey: ['admin-global-control-health'],
    queryFn: async () => {
      const res = await api.get('/admin/global-control/system-health');
      return res.data?.data;
    },
    staleTime: 30_000,
  });

  const backupMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/admin/global-control/backup-now');
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Sauvegarde créée avec succès.');
      queryClient.invalidateQueries({ queryKey: ['admin-global-control-health'] });
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Impossible de lancer la sauvegarde.'),
  });

  const enforce2faMutation = useMutation({
    mutationFn: async (required: boolean) => {
      const res = await api.post('/admin/global-control/enforce-admin-2fa', { required });
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Politique 2FA mise à jour.');
      queryClient.invalidateQueries({ queryKey: ['admin-global-control-health'] });
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || 'Erreur lors de la mise à jour 2FA.'),
  });

  const handleDownloadCndpPdf = () => {
    openAuthenticatedUrl('/api/admin/global-control/cndp-audit-pdf');
  };

  const handleDownloadBackup = (filename: string) => {
    openAuthenticatedUrl(`/api/admin/global-control/backups/${encodeURIComponent(filename)}/download`);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-base font-black text-foreground flex items-center gap-2">
            <Server className="w-4 h-4 text-[#DFA642]" />
            <span>Santé Serveur, Sauvegardes, 2FA &amp; Audit CNDP 09-08</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Supervision temps réel PostgreSQL/Redis, sauvegardes compressées (rétention 14 jours) et rapport officiel mensuel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background hover:bg-muted px-3 py-2 text-xs font-bold text-foreground cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 text-primary', isFetching && 'animate-spin')} />
            <span>Vérifier</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCndpPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3F] hover:bg-[#133463] text-[#DFA642] border border-[#DFA642]/40 px-3.5 py-2 text-xs font-extrabold shadow-sm cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Rapport Audit CNDP (PDF)</span>
          </button>
        </div>
      </div>

      {/* 4 Live Infrastructure & Security Health Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-blue-500" />
              Base de Données
            </span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-[10px] font-black uppercase',
                data?.database.status === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-600'
              )}
            >
              {isLoading ? '…' : data?.database.status === 'ok' ? 'OK' : 'ALERTE'}
            </span>
          </div>
          <p className="text-sm font-black text-foreground">
            {data?.database.driver?.toUpperCase() || 'PGSQL'} · {data?.database.latency_ms ?? 0} ms
          </p>
          <p className="text-[11px] text-muted-foreground">
            {data?.database.size_mb !== null && data?.database.size_mb !== undefined
              ? `Taille : ${data.database.size_mb} Mo`
              : 'Connexion active'}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Cache &amp; Redis
            </span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-[10px] font-black uppercase',
                data?.cache.status === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600'
              )}
            >
              {isLoading ? '…' : data?.cache.status === 'ok' ? 'OK' : 'DÉGRADÉ'}
            </span>
          </div>
          <p className="text-sm font-black text-foreground">
            {data?.cache.driver?.toUpperCase() || 'REDIS'} · {data?.cache.latency_ms ?? 0} ms
          </p>
          <p className="text-[11px] text-muted-foreground">Rate-limiting &amp; sessions actifs</p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-amber-500" />
              Stockage Disque
            </span>
            <span className="text-[11px] font-black text-foreground tabular-nums">
              {data?.disk.used_pct ?? 0}%
            </span>
          </div>
          <p className="text-sm font-black text-foreground tabular-nums">
            {data?.disk.free_gb ?? 0} Go libres
          </p>
          <p className="text-[11px] text-muted-foreground">
            sur {data?.disk.total_gb ?? 0} Go au total
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#DFA642]" />
              Durcissement Web
            </span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-[10px] font-black uppercase',
                data && !data.security.app_debug
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-600'
              )}
            >
              {data?.security.app_debug ? 'DEBUG ON' : 'LOCKED'}
            </span>
          </div>
          <p className="text-sm font-black text-foreground">
            Tokens {Math.round((data?.security.sanctum_expiration_minutes ?? 480) / 60)}h · Idle 30m
          </p>
          <p className="text-[11px] text-muted-foreground">
            2FA Admins : {data?.security.admin_2fa_enabled ?? 0}/{data?.security.admin_total ?? 0} actifs
          </p>
        </div>
      </div>

      {/* Bottom Split: Admin 2FA Policy + On-Demand DB Backups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Admin 2FA Policy */}
        <div className="rounded-xl border border-border bg-background/50 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
              <KeyRound className="w-4 h-4 text-[#DFA642]" />
              <span>Politique 2FA Obligatoire (Administration)</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Lorsque cette politique est activée, tous les comptes{' '}
              <strong>Super Admin, Direction &amp; Scolarité</strong> sont automatiquement invités à configurer Google
              Authenticator dès leur prochaine connexion.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
              <span className="px-2 py-0.5 rounded-md bg-muted font-bold">
                Actifs 2FA : {data?.security.admin_2fa_enabled ?? 0}/{data?.security.admin_total ?? 0}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                Obligatoires : {data?.security.admin_2fa_required ?? 0}/{data?.security.admin_total ?? 0}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={enforce2faMutation.isPending}
              onClick={() => enforce2faMutation.mutate(!data?.security.all_admins_enforced)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60',
                data?.security.all_admins_enforced
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 hover:bg-amber-500/25'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              )}
            >
              {data?.security.all_admins_enforced ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Relâcher la 2FA obligatoire</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Exiger la 2FA pour tous les Admins</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* On-Demand Backups */}
        <div className="rounded-xl border border-border bg-background/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
              <Database className="w-4 h-4 text-[#DFA642]" />
              <span>Sauvegardes Base de Données ({data?.backups.length ?? 0}/14)</span>
            </div>
            <button
              type="button"
              disabled={backupMutation.isPending}
              onClick={() => backupMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{backupMutation.isPending ? 'Sauvegarde…' : 'Sauvegarder maintenant'}</span>
            </button>
          </div>

          {!data?.backups || data.backups.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">
              Aucune sauvegarde archivée pour le moment. Cliquez sur « Sauvegarder maintenant » pour créer votre premier point de restauration.
            </p>
          ) : (
            <div className="divide-y divide-border max-h-40 overflow-y-auto">
              {data.backups.slice(0, 5).map((b) => (
                <div key={b.filename} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-foreground truncate">{b.filename}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {b.created_at} · {b.size_kb} Ko
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadBackup(b.filename)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-card hover:bg-muted text-[11px] font-bold cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Télécharger</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
