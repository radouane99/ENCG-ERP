import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  RefreshCw,
  Users,
  CheckCircle2,
  BarChart3,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  QrCode,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { cn } from '@shared/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { examsApi } from '@shared/api/exams';
import {
  KhatamStar,
  ZelligeCornerWatermark,
  ZelligeFrieze,
} from '@shared/components/layout/FassiZelligeMotifs';

interface LiveScanItem {
  id?: number | string;
  student_name?: string;
  cne?: string;
  room_name?: string;
  scanned_at?: string;
  time?: string;
}

interface LiveConfirmationItem {
  id?: number | string;
  professor_name?: string;
  room_name?: string;
  confirmed_at?: string;
  time?: string;
}

function RadialGauge({
  percent,
  color,
  label,
}: {
  percent: number;
  color: string;
  label: string;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference * (1 - clamped / 100);

  return (
    <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
      <svg className="w-32 h-32 -rotate-90" viewBox="0 0 124 124" aria-label={`${label}: ${clamped}%`}>
        <circle
          cx="62"
          cy="62"
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-border"
          strokeWidth="9"
        />
        <circle
          cx="62"
          cy="62"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold font-mono tabular-nums text-foreground">{clamped}%</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

export default function AdminExamGlobalLiveDashboardPage() {
  const { sessionId } = useParams();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { data: liveData, refetch, isFetching, isPending, isError, dataUpdatedAt } = useQuery({
    queryKey: ['global-live-attendance', sessionId],
    queryFn: () => examsApi.getGlobalLiveStats(Number(sessionId)),
    refetchInterval: autoRefresh ? 5000 : false,
    enabled: !!sessionId,
  });

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser blocked fullscreen gesture
    }
  };

  const stats = liveData?.data || {
    session_name: '',
    students: { total: 0, present: 0, absent: 0, unrecorded: 0, latest_scans: [] },
    professors: { total: 0, present: 0, confirmed: 0, absent: 0, latest_confirmations: [] },
  };

  const studentProgress =
    stats.students.total > 0 ? Math.round((stats.students.present / stats.students.total) * 100) : 0;
  const profConfirmProgress =
    stats.professors.total > 0 ? Math.round((stats.professors.confirmed / stats.professors.total) * 100) : 0;

  const latestScans: LiveScanItem[] = Array.isArray(stats.students.latest_scans)
    ? stats.students.latest_scans
    : [];
  const latestConfirmations: LiveConfirmationItem[] = Array.isArray(stats.professors.latest_confirmations)
    ? stats.professors.latest_confirmations
    : [];

  const lastSyncLabel = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '—';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-20">
      {/* ── Mission Control Banner (Bleu de Fès & Zellige) ── */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0 text-white">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-13 h-13 rounded-xl bg-[#0B1F3F] border-2 border-[#DFA642]/60 flex items-center justify-center shrink-0">
              <BarChart3 className="w-6 h-6 text-[#DFA642]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-widest text-[#DFA642]">
                  <KhatamStar size={10} className="text-[#DFA642]" />
                  <span>Salle de Contrôle Examens · ENCG Fès</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>{autoRefresh ? 'Flux Live 5s' : 'En Pause'} · {lastSyncLabel}</span>
                </span>
              </div>
              <h1 className="text-white erp-page-title">Supervision de la Session en Direct</h1>
              <p className="text-xs sm:text-sm text-blue-100/85 mt-0.5">
                Session active : <strong className="text-white">{stats?.session_name || 'Chargement…'}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className="h-10 px-3.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {autoRefresh ? <Pause className="w-3.5 h-3.5 text-[#DFA642]" /> : <Play className="w-3.5 h-3.5 text-emerald-300" />}
              <span>{autoRefresh ? 'Pause' : 'Reprendre'}</span>
            </button>

            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="h-10 px-3.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn('w-3.5 h-3.5 text-[#DFA642]', isFetching && 'animate-spin')} />
              <span>Actualiser</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="h-10 px-3.5 rounded-xl bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Quitter TV' : 'Mode TV / Salle'}</span>
            </button>

            <Link
              to="/admin/exams/sessions"
              className="h-10 px-3.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Sessions</span>
            </Link>
          </div>
        </div>
      </div>

      {isPending && (
        <div role="status" className="rounded-xl border border-border bg-card p-4 text-xs font-semibold text-muted-foreground">
          Chargement des pointages en direct…
        </div>
      )}
      {isError && (
        <div role="alert" className="rounded-xl border border-[#A31F24]/40 bg-[#A31F24]/8 p-4 text-xs font-semibold text-[#A31F24] dark:text-[#E57376]">
          Suivi temporairement indisponible. Les valeurs précédentes ne confirment pas l’état actuel ; actualisez.
        </div>
      )}
      {!isPending && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground font-mono tabular-nums">{stats.students.unrecorded ?? 0}</strong> pointage(s) encore à saisir. Les totaux comptent les convocations par épreuve.
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#1F615D] dark:text-[#66C7C1] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Émargement QR certifié en salle</span>
          </span>
        </div>
      )}

      {/* ── Main Gauges & Counters ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Students Live Panel */}
        <div className="bg-card erp-surface rounded-2xl border border-border border-t-[3px] border-t-[#133A72] p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
              <Users className="w-5 h-5 text-primary" />
              <span>Présence Étudiants</span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20 tabular-nums">
              {stats.students.total} convoqués
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <RadialGauge percent={studentProgress} color="#133A72" label="Présents" />
            <div className="grid grid-cols-3 gap-3 flex-1 w-full">
              <div className="bg-muted/40 p-3.5 rounded-xl border border-border">
                <div className="text-[11px] text-muted-foreground font-semibold">Convoqués</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-foreground mt-1">{stats.students.total}</div>
              </div>
              <div className="bg-[#2A7B76]/10 p-3.5 rounded-xl border border-[#2A7B76]/25">
                <div className="text-[11px] text-[#1F615D] dark:text-[#66C7C1] font-semibold">Présents</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#1F615D] dark:text-[#66C7C1] mt-1">{stats.students.present}</div>
              </div>
              <div className="bg-[#A31F24]/10 p-3.5 rounded-xl border border-[#A31F24]/25">
                <div className="text-[11px] text-[#A31F24] dark:text-[#E57376] font-semibold">Absents</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#A31F24] dark:text-[#E57376] mt-1">{stats.students.absent}</div>
              </div>
            </div>
          </div>

          {/* Live Student QR Scans Feed */}
          <div className="pt-4 border-t border-border/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <QrCode className="w-3.5 h-3.5 text-primary" />
                <span>Derniers scans QR en salle</span>
              </span>
              <span className="tabular-nums">{latestScans.length} récent(s)</span>
            </div>
            {latestScans.length === 0 ? (
              <p className="text-xs text-muted-foreground py-3 text-center rounded-xl bg-muted/30 border border-border/60">
                En attente des premiers scans de cartes étudiantes / convocations…
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {latestScans.slice(0, 8).map((scan, idx) => (
                  <div
                    key={scan.id ?? idx}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-muted/35 border border-border/70 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-foreground block truncate">
                        {scan.student_name || 'Étudiant scanné'}
                      </span>
                      <span className="text-[10.5px] font-mono text-muted-foreground">
                        {scan.cne ? `CNE ${scan.cne}` : ''}{scan.room_name ? ` · ${scan.room_name}` : ''}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[#1F615D] dark:text-[#66C7C1] shrink-0">
                      <Clock className="w-3 h-3" />
                      {scan.time || scan.scanned_at || 'À l’instant'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Proctors / Surveillants Live Panel */}
        <div className="bg-card erp-surface rounded-2xl border border-border border-t-[3px] border-t-[#2A7B76] p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2" style={{ fontFamily: 'var(--font-academic)' }}>
              <CheckCircle2 className="w-5 h-5 text-[#2A7B76]" />
              <span>Surveillants (Enseignants)</span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25 tabular-nums">
              {stats.professors.total} affectés
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <RadialGauge percent={profConfirmProgress} color="#2A7B76" label="Confirmés" />
            <div className="grid grid-cols-3 gap-3 flex-1 w-full">
              <div className="bg-muted/40 p-3.5 rounded-xl border border-border">
                <div className="text-[11px] text-muted-foreground font-semibold">Affectés</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-foreground mt-1">{stats.professors.total}</div>
              </div>
              <div className="bg-[#2A7B76]/10 p-3.5 rounded-xl border border-[#2A7B76]/25">
                <div className="text-[11px] text-[#1F615D] dark:text-[#66C7C1] font-semibold">Confirmés</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#1F615D] dark:text-[#66C7C1] mt-1">{stats.professors.confirmed}</div>
              </div>
              <div className="bg-[#A31F24]/10 p-3.5 rounded-xl border border-[#A31F24]/25">
                <div className="text-[11px] text-[#A31F24] dark:text-[#E57376] font-semibold">Absents</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#A31F24] dark:text-[#E57376] mt-1">{stats.professors.absent}</div>
              </div>
            </div>
          </div>

          {/* Live Proctor Confirmations Feed */}
          <div className="pt-4 border-t border-border/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2A7B76]" />
                <span>Dernières confirmations de surveillance</span>
              </span>
              <span className="tabular-nums">{latestConfirmations.length} récente(s)</span>
            </div>
            {latestConfirmations.length === 0 ? (
              <p className="text-xs text-muted-foreground py-3 text-center rounded-xl bg-muted/30 border border-border/60">
                En attente des confirmations de présence des surveillants…
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {latestConfirmations.slice(0, 8).map((conf, idx) => (
                  <div
                    key={conf.id ?? idx}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-muted/35 border border-border/70 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-foreground block truncate">
                        {conf.professor_name || 'Surveillant confirmé'}
                      </span>
                      {conf.room_name && (
                        <span className="text-[10.5px] font-mono text-muted-foreground">{conf.room_name}</span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[#1F615D] dark:text-[#66C7C1] shrink-0">
                      <Clock className="w-3 h-3" />
                      {conf.time || conf.confirmed_at || 'Confirmé'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
