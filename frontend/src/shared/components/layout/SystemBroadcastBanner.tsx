import { useEffect, useState } from 'react';
import { AlertTriangle, Megaphone, Wrench, X } from 'lucide-react';
import api from '@shared/lib/api';
import { useAuthStore } from '@stores/authStore';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeFrieze } from './FassiZelligeMotifs';

interface SystemStatusPayload {
  maintenance: {
    active: boolean;
    message: string;
    eta?: string;
  };
  broadcast: {
    active: boolean;
    level: 'info' | 'warning' | 'urgent';
    message: string;
    updated_at?: string;
  };
}

interface SystemBroadcastBannerProps {
  /** When true (e.g. on /campus-tv), shows broadcast banner without blocking maintenance screen */
  tvMode?: boolean;
}

export default function SystemBroadcastBanner({ tvMode = false }: SystemBroadcastBannerProps) {
  const hasAnyRole = useAuthStore((s) => s.hasAnyRole);
  const [status, setStatus] = useState<SystemStatusPayload | null>(null);
  const [dismissedMsg, setDismissedMsg] = useState<string | null>(null);

  const isAdmin = hasAnyRole([
    'admin',
    'super-admin',
    'super_admin',
    'institution-admin',
    'institution_admin',
    'director',
  ]);

  useEffect(() => {
    let active = true;
    const load = () => {
      api
        .get('/v1/public/system-status', { suppressToast: true } as any)
        .then((res) => {
          if (active && res.data?.data) {
            setStatus(res.data.data as SystemStatusPayload);
          }
        })
        .catch(() => {});
    };
    load();
    const id = window.setInterval(load, 45_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  // 1. Fullscreen Fassi Zellige Maintenance Mode Screen (for non-admin users)
  if (!tvMode && !isAdmin && status?.maintenance?.active) {
    return (
      <div className="fixed inset-0 z-[10001] flex flex-col bg-[#07152B] text-white">
        <ZelligeFrieze height={8} />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-3xl border border-[#DFA642]/35 bg-[#0B1F3F] p-8 text-center shadow-2xl space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#DFA642]/15 text-[#DFA642] ring-1 ring-[#DFA642]/40">
              <Wrench className="h-8 w-8" />
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#DFA642]/15 px-3.5 py-1 text-xs font-extrabold text-[#DFA642] uppercase tracking-wider">
              <KhatamStar className="h-3.5 w-3.5" />
              <span>ENCG Fès · USMBA</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              Maintenance Technique en Cours
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              {status.maintenance.message ||
                'Notre plateforme est momentanément en maintenance. Merci de réessayer dans quelques minutes.'}
            </p>
            {status.maintenance.eta && (
              <div className="inline-block rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#DFA642]">
                Retour estimé : {status.maintenance.eta}
              </div>
            )}
          </div>
        </div>
        <ZelligeFrieze height={6} />
      </div>
    );
  }

  const broadcast = status?.broadcast;
  if (!broadcast?.active || !broadcast.message) return null;
  if (!tvMode && dismissedMsg === broadcast.message) return null;

  const levelStyles =
    broadcast.level === 'urgent'
      ? 'bg-rose-600 text-white border-rose-400/50'
      : broadcast.level === 'warning'
        ? 'bg-amber-400 text-[#0B1F3F] border-amber-500/50'
        : 'bg-[#0B1F3F] text-amber-200 border-[#DFA642]/40';

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border px-4 py-2.5 text-xs font-bold shadow-sm',
        tvMode ? 'rounded-none border-x-0' : 'mb-3 rounded-xl',
        levelStyles
      )}
      role="status"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {broadcast.level === 'urgent' ? (
          <AlertTriangle className="h-4 w-4 shrink-0 animate-pulse" />
        ) : (
          <Megaphone className="h-4 w-4 shrink-0" />
        )}
        <span className="leading-snug">{broadcast.message}</span>
      </div>

      {!tvMode && (
        <button
          type="button"
          onClick={() => setDismissedMsg(broadcast.message)}
          aria-label="Fermer l’annonce"
          className="p-1 rounded-lg hover:bg-black/15 transition-colors cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
