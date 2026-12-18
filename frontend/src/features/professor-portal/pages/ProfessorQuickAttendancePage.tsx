import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  QrCode,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@shared/lib/api';
import { cn } from '@shared/lib/utils';
import { QRScannerModal } from '../components/QRScannerModal';
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

interface ProfSession {
  id: number | string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  module_id: number;
  module_name: string;
  group_id: number;
  group_code: string;
  session_type: string;
  room: string;
  lifecycle?: string;
}

interface MergedSessionGroup extends ProfSession {
  mergedSessions: ProfSession[];
  groupCodes: string[];
  durationHours: number;
}

const DAYS = [
  { id: 1, short: 'Lun', full: 'Lundi' },
  { id: 2, short: 'Mar', full: 'Mardi' },
  { id: 3, short: 'Mer', full: 'Mercredi' },
  { id: 4, short: 'Jeu', full: 'Jeudi' },
  { id: 5, short: 'Ven', full: 'Vendredi' },
  { id: 6, short: 'Sam', full: 'Samedi' },
];

function getTodayIsoDay(): number {
  const jsDay = new Date().getDay(); // 0=Sun, 1=Mon...6=Sat
  return jsDay >= 1 && jsDay <= 6 ? jsDay : 1;
}

function toMinutes(timeStr?: string): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatShortTime(timeStr?: string): string {
  if (!timeStr) return '';
  return timeStr.slice(0, 5);
}

/**
 * Ultra-simple 2-click Attendance ("Appel du Jour") page for ENCG Fès Professors.
 * Automatically opens on today's scheduled sessions so the professor taps ONE button
 * ("Faire l'Appel") to mark absences or flash an Amphi QR without navigating complex toolbars.
 */
export default function ProfessorQuickAttendancePage() {
  const todayDay = getTodayIsoDay();
  const [selectedDay, setSelectedDay] = useState<number>(todayDay);
  const [activeSession, setActiveSession] = useState<any | null>(null);

  const { data: scheduleRes, isLoading } = useQuery({
    queryKey: ['professor-personal-schedule'],
    queryFn: () => api.get('/professor-portal/schedule').then((res) => res.data),
    staleTime: 60_000,
  });

  const publishedSessions: ProfSession[] = useMemo(() => {
    const raw = Array.isArray(scheduleRes?.data) ? scheduleRes.data : [];
    return raw
      .filter((item: any) => !item.lifecycle || item.lifecycle === 'PUBLISHED')
      .map((item: any) => ({
        ...item,
        session_id: item.id,
        title: item.module_name,
        location: item.room,
        group: item.group_code,
        time_formatted: `${formatShortTime(item.start_time)} - ${formatShortTime(item.end_time)}`,
      }));
  }, [scheduleRes?.data]);

  const mergedPublishedSessions: MergedSessionGroup[] = useMemo(() => {
    const map = new Map<string, MergedSessionGroup>();
    for (const s of publishedSessions) {
      const slotKey = `${Number(s.day_of_week)}|${formatShortTime(s.start_time)}|${formatShortTime(s.end_time)}|${s.module_id}|${(s.session_type || 'CM').toUpperCase()}`;
      const existing = map.get(slotKey);
      if (existing) {
        existing.mergedSessions.push(s);
        if (s.group_code && !existing.groupCodes.includes(s.group_code)) {
          existing.groupCodes.push(s.group_code);
        }
      } else {
        const durMins = Math.max(0, toMinutes(s.end_time) - toMinutes(s.start_time));
        map.set(slotKey, {
          ...s,
          mergedSessions: [s],
          groupCodes: s.group_code ? [s.group_code] : [],
          durationHours: Math.round((durMins / 60) * 10) / 10 || 2,
        });
      }
    }
    return Array.from(map.values());
  }, [publishedSessions]);

  const daySessions = useMemo(() => {
    return mergedPublishedSessions
      .filter((s) => Number(s.day_of_week) === selectedDay)
      .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));
  }, [mergedPublishedSessions, selectedDay]);

  const sessionCountByDay = useMemo(() => {
    const map: Record<number, number> = {};
    for (const s of mergedPublishedSessions) {
      const d = Number(s.day_of_week);
      map[d] = (map[d] || 0) + 1;
    }
    return map;
  }, [mergedPublishedSessions]);

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  const startCall = useMutation({
    mutationFn: async (session: MergedSessionGroup) => {
      const response = await api.post('/professor/attendance/start', {
        module_id: session.module_id,
        group_id: session.group_id,
        session_type: session.session_type,
        room_name: session.room,
      });
      const groupIds = Array.from(
        new Set(session.mergedSessions.map((s) => Number(s.group_id)).filter((id) => id > 0))
      );
      return {
        ...session,
        group: session.groupCodes.length > 0 ? session.groupCodes.join(' + ') : session.group_code,
        group_ids: groupIds,
        attendance_session_id: response.data.session.id,
        attendance_date: response.data.session.session_date,
      };
    },
    onSuccess: (session) => setActiveSession(session),
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || "Impossible de démarrer la feuille d'appel."),
  });

  const todayFormatted = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      {/* Clean Royal Navy & Gold Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#0F2952] to-[#133463] text-white shadow-lg border border-[#DFA642]/30">
        <ZelligeFrieze height={4} />
        <div className="p-5 space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/40 px-3 py-0.5 text-[10px] font-extrabold text-[#DFA642] uppercase tracking-wider">
            <KhatamStar className="w-3 h-3" />
            <span>Émargement Simplifié · 2 Clics</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-[#DFA642] shrink-0" />
            <span>Appel du Jour</span>
          </h1>
          <p className="text-xs text-slate-300 capitalize flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#DFA642]" />
            <span>{todayFormatted}</span>
          </p>
        </div>
      </div>

      {/* Simple Day Selector Pills (Auto-focused on Today) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {DAYS.map((day) => {
          const isSelected = selectedDay === day.id;
          const isToday = todayDay === day.id;
          const count = sessionCountByDay[day.id] || 0;
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setSelectedDay(day.id)}
              className={cn(
                'relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer border',
                isSelected
                  ? 'bg-[#0B1F3F] text-[#DFA642] border-[#DFA642]/50 shadow-sm'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              )}
            >
              <span>{day.short}</span>
              {count > 0 && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.2 text-[10px] font-mono font-bold',
                    isSelected ? 'bg-[#DFA642] text-[#0B1F3F]' : 'bg-muted text-foreground'
                  )}
                >
                  {count}
                </span>
              )}
              {isToday && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                  title="Aujourd'hui"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Sessions List for Selected Day */}
      {isLoading ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-xs text-muted-foreground">
          Chargement de vos séances…
        </div>
      ) : daySessions.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <div className="text-sm font-extrabold text-foreground">
            Aucune séance programmée pour {DAYS.find((d) => d.id === selectedDay)?.full}
          </div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Sélectionnez un autre jour ci-dessus pour préparer ou lancer une feuille d’appel.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {daySessions.map((session) => {
            const isNow =
              selectedDay === todayDay &&
              nowMinutes >= toMinutes(session.start_time) - 15 &&
              nowMinutes <= toMinutes(session.end_time) + 15;

            return (
              <div
                key={session.id}
                className={cn(
                  'rounded-2xl border bg-card p-4 sm:p-5 shadow-xs transition-all space-y-3.5',
                  isNow
                    ? 'border-emerald-500/60 ring-2 ring-emerald-500/20'
                    : 'border-border'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F3F] px-2.5 py-0.5 text-[11px] font-black text-[#DFA642] uppercase">
                        {session.session_type || 'CM'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-primary">
                        <Clock className="w-3.5 h-3.5" />
                        {formatShortTime(session.start_time)} – {formatShortTime(session.end_time)}
                      </span>
                      {isNow && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          EN COURS
                        </span>
                      )}
                    </div>

                    <h2 className="text-base sm:text-lg font-black text-foreground leading-snug">
                      {session.module_name}
                    </h2>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap pt-0.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Users className="w-3.5 h-3.5 text-primary" />
                        {session.groupCodes.length > 0 ? session.groupCodes.join(' + ') : session.group_code}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        {session.room || 'Salle ENCG'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-bold">
                        {session.mergedSessions.length > 1
                          ? `Séance réunie (${session.mergedSessions.length} groupes · ${session.durationHours}h)`
                          : `${session.durationHours}h`}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={startCall.isPending}
                  onClick={() => startCall.mutate(session)}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0B1F3F] to-[#163A70] hover:from-[#13325b] hover:to-[#1d4b8f] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
                >
                  <QrCode className="w-4 h-4 text-[#DFA642] shrink-0" />
                  <span>
                    {startCall.isPending
                      ? 'Ouverture de la feuille…'
                      : session.mergedSessions.length > 1
                        ? `Faire l'Appel (${session.groupCodes.join(' + ')})`
                        : "Faire l'Appel (Liste / QR)"}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle shortcut to Advanced Roster & Stats */}
      <div className="rounded-2xl border border-border bg-muted/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Besoin des outils avancés (Stats, Rattrapage, Export complet) ?</span>
        </div>
        <Link
          to="/professor/students"
          className="inline-flex items-center gap-1 font-extrabold text-primary hover:underline shrink-0"
        >
          <span>Ouvrir la vue complète</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Dual-Mode Attendance Modal (1-Click Checklist + QR Amphi + Cahier de Texte +2h) */}
      <QRScannerModal
        isOpen={Boolean(activeSession)}
        onClose={() => setActiveSession(null)}
        sessionId={activeSession?.id ?? ''}
        attendanceSessionId={activeSession?.attendance_session_id}
        attendanceDate={activeSession?.attendance_date}
        sessionData={activeSession}
      />
    </div>
  );
}
