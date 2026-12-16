import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  GraduationCap,
  MapPin,
  QrCode,
  ScanLine,
  Sparkles,
  Stamp,
  UserX,
  WifiOff,
} from 'lucide-react';
import api from '@shared/lib/api';
import { cn } from '@shared/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import {
  buildUserCacheKey,
  formatOfflineSyncTime,
  loadOfflineCache,
  saveOfflineCache,
} from '@shared/lib/offlineCache';

interface StudentSession {
  id: number | string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  title: string;
  room: string;
  type: 'CM' | 'TD' | 'TP';
  professor: string;
}

interface ConvocationItem {
  id: number;
  module: string;
  date: string;
  time: string;
  room: string;
  seat?: string;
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
  const jsDay = new Date().getDay();
  return jsDay >= 1 && jsDay <= 6 ? jsDay : 1;
}

function toMinutes(timeStr?: string): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function parseFrenchDateCountdown(dateStr: string): { daysLeft: number | null; label: string } {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((dateStr || '').trim());
  if (!match) return { daysLeft: null, label: dateStr };
  const target = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { daysLeft: diffDays, label: 'Passé' };
  if (diffDays === 0) return { daysLeft: 0, label: "Aujourd'hui" };
  if (diffDays === 1) return { daysLeft: 1, label: 'Demain' };
  return { daysLeft: diffDays, label: `J-${diffDays}` };
}

/**
 * Ultra-simple mobile-first "Ma Journée" page for ENCG Fès Students.
 * Shows today's classes with live "EN COURS" indicator, official Section/TD Sub-Group,
 * 4 essential 1-tap actions (Scan QR, Carte QR, Attestation, Notes), and next exam.
 */
export default function StudentTodayPage() {
  const { user } = useAuthStore();
  const todayDay = getTodayIsoDay();
  const [selectedDay, setSelectedDay] = useState<number>(todayDay);
  const [offlineSyncAt, setOfflineSyncAt] = useState<string | null>(null);

  const scheduleCacheKey = buildUserCacheKey('student_schedule', user?.id);
  const dashCacheKey = buildUserCacheKey('student_schedule_dash', user?.id);

  const { data: dashData } = useQuery({
    queryKey: ['student-today-dashboard', user?.id],
    initialData: () => loadOfflineCache<any>(dashCacheKey)?.data ?? undefined,
    queryFn: async () => {
      try {
        const res = await api.get('/student-portal/dashboard', { suppressToast: true } as any);
        const payload = res.data?.data ?? {};
        saveOfflineCache(dashCacheKey, payload);
        return payload;
      } catch {
        return loadOfflineCache<any>(dashCacheKey)?.data ?? {};
      }
    },
    staleTime: 60_000,
  });

  const { data: rawSchedule = [], isLoading: loadingSchedule } = useQuery({
    queryKey: ['student-today-schedule', user?.id],
    initialData: () => loadOfflineCache<any[]>(scheduleCacheKey)?.data ?? undefined,
    retry: 1,
    queryFn: async () => {
      try {
        const res = await api.get('/v1/student-portal/schedule', { suppressToast: true } as any);
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        saveOfflineCache(scheduleCacheKey, rows);
        setOfflineSyncAt(null);
        return rows;
      } catch (err) {
        const cached = loadOfflineCache<any[]>(scheduleCacheKey);
        if (cached?.data) {
          setOfflineSyncAt(cached.cachedAt);
          return cached.data;
        }
        throw err;
      }
    },
    staleTime: 60_000,
  });

  const { data: convocations = [] } = useQuery<ConvocationItem[]>({
    queryKey: ['student-today-convocations', user?.id],
    queryFn: async () => {
      try {
        const res = await api.get('/student-portal/convocations', { suppressToast: true } as any);
        return Array.isArray(res.data?.convocations) ? res.data.convocations : [];
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
  });

  const sessions: StudentSession[] = useMemo(() => {
    if (!Array.isArray(rawSchedule)) return [];
    return rawSchedule.map((item: any, idx: number) => {
      const rawTime = String(item.time || `${item.start_time || '08:30'} - ${item.end_time || '10:30'}`);
      const parts = rawTime.split('-').map((t) => t.trim().slice(0, 5));
      const rawType = String(item.raw_type || item.type || 'CM').toUpperCase();
      const type: 'CM' | 'TD' | 'TP' = rawType.includes('TP')
        ? 'TP'
        : rawType.includes('TD')
          ? 'TD'
          : 'CM';

      return {
        id: item.id || idx + 1,
        day_of_week: Number(item.day_of_week || 1),
        start_time: parts[0] || '08:30',
        end_time: parts[1] || '10:30',
        title: item.title || item.module_name || item.module || `Séance ${idx + 1}`,
        room: item.location || item.room || item.room_name || 'Salle à confirmer',
        type,
        professor: item.professor || 'Enseignant ENCG',
      };
    });
  }, [rawSchedule]);

  const daySessions = useMemo(() => {
    return sessions
      .filter((s) => s.day_of_week === selectedDay)
      .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));
  }, [sessions, selectedDay]);

  const sessionCountByDay = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const s of sessions) {
      counts[s.day_of_week] = (counts[s.day_of_week] || 0) + 1;
    }
    return counts;
  }, [sessions]);

  const upcomingExam = useMemo(() => {
    const future = convocations.filter((c) => {
      const cd = parseFrenchDateCountdown(c.date);
      return cd.daysLeft === null || cd.daysLeft >= 0;
    });
    return future[0] || null;
  }, [convocations]);

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const userAny = user as any;
  const academicInfo = dashData?.academic_info || userAny?.academic_info;
  const studentSection = dashData?.section || academicInfo?.section_label || userAny?.section || 'Section 1';
  const studentSubGroup = dashData?.sub_group || academicInfo?.sub_group || userAny?.sub_group || 'G1.1';
  const gpa = dashData?.gpa !== undefined && dashData?.gpa !== null ? Number(dashData.gpa) : null;
  const unjustifiedAbsences = Number(dashData?.absences?.unjustified ?? 0);
  const firstName = (user?.name || 'Étudiant').split(' ')[0];

  const todayFormatted = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      {/* Royal Navy & Gold Student Daily Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#0F2952] to-[#133463] text-white shadow-lg border border-[#DFA642]/30">
        <ZelligeFrieze height={4} />
        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/40 px-3 py-0.5 text-[10px] font-extrabold text-[#DFA642] uppercase tracking-wider">
              <KhatamStar className="w-3 h-3" />
              <span>Ma Journée · ENCG Fès</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold">
              <span className="px-2.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-white">
                {studentSection}
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-[#DFA642]/20 border border-[#DFA642]/40 text-[#DFA642]">
                TD {studentSubGroup}
              </span>
            </div>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              Bonjour, {firstName}
            </h1>
            <p className="text-xs text-slate-300 capitalize flex items-center gap-1.5 mt-1">
              <Calendar className="w-3.5 h-3.5 text-[#DFA642]" />
              <span>{todayFormatted}</span>
            </p>
          </div>

          {/* 3 Compact Status Pills */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <Link
              to="/student/grades"
              className="rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 p-2.5 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Moyenne</p>
              <p className="text-base sm:text-lg font-black text-[#DFA642] tabular-nums mt-0.5">
                {gpa !== null ? `${gpa.toFixed(2)}/20` : '—'}
              </p>
            </Link>

            <Link
              to="/student/absences"
              className={cn(
                'rounded-xl border p-2.5 transition-colors',
                unjustifiedAbsences >= 2
                  ? 'bg-rose-500/20 border-rose-400/40'
                  : 'bg-white/8 hover:bg-white/12 border-white/10'
              )}
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Absences</p>
              <p className="text-base sm:text-lg font-black text-white tabular-nums mt-0.5 flex items-center gap-1">
                <span>{unjustifiedAbsences}</span>
                {unjustifiedAbsences >= 2 && <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />}
              </p>
            </Link>

            <Link
              to="/student/convocations"
              className="rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 p-2.5 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Examen</p>
              <p className="text-sm sm:text-base font-black text-emerald-300 truncate mt-0.5">
                {upcomingExam ? parseFrenchDateCountdown(upcomingExam.date).label : 'Aucun'}
              </p>
            </Link>
          </div>
        </div>
      </div>

      {/* Offline Sync Notice (if in Amphi without network) */}
      {offlineSyncAt && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Mode hors-ligne · Emploi du temps synchronisé ({formatOfflineSyncTime(offlineSyncAt)})</span>
        </div>
      )}

      {/* 4 Essential 1-Tap Actions (2x2 Mobile Grid) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Link
          to="/attendance/scan"
          className="flex flex-col items-start gap-2 rounded-2xl bg-card border border-border p-3.5 hover:border-emerald-500/50 transition-all shadow-sm active:scale-[0.98]"
        >
          <span className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <ScanLine className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-foreground leading-tight">Scanner Présence</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">QR de la séance</p>
          </div>
        </Link>

        <Link
          to="/student/card"
          className="flex flex-col items-start gap-2 rounded-2xl bg-card border border-border p-3.5 hover:border-[#DFA642]/60 transition-all shadow-sm active:scale-[0.98]"
        >
          <span className="w-10 h-10 rounded-xl bg-[#0B1F3F] text-[#DFA642] flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-foreground leading-tight">Ma Carte QR</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Pass campus 24/7</p>
          </div>
        </Link>

        <Link
          to="/student/documents"
          className="flex flex-col items-start gap-2 rounded-2xl bg-card border border-border p-3.5 hover:border-amber-500/50 transition-all shadow-sm active:scale-[0.98]"
        >
          <span className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Stamp className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-foreground leading-tight">Attestation PDF</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Demande 1-clic</p>
          </div>
        </Link>

        <Link
          to="/student/grades"
          className="flex flex-col items-start gap-2 rounded-2xl bg-card border border-border p-3.5 hover:border-blue-500/50 transition-all shadow-sm active:scale-[0.98]"
        >
          <span className="w-10 h-10 rounded-xl bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-foreground leading-tight">Mes Notes</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Relevés & LMD</p>
          </div>
        </Link>
      </div>

      {/* Upcoming Exam Banner (Only if an exam is scheduled) */}
      {upcomingExam && (
        <Link
          to="/student/convocations"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 hover:bg-amber-500/15 transition-colors"
        >
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Prochain Examen · {parseFrenchDateCountdown(upcomingExam.date).label}</span>
            </div>
            <p className="text-sm font-bold text-foreground truncate mt-0.5">{upcomingExam.module}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {upcomingExam.date} · {upcomingExam.time} · {upcomingExam.room}
              {upcomingExam.seat ? ` · Place ${upcomingExam.seat}` : ''}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
        </Link>
      )}

      {/* Day Selector Pills (Auto-focused on Today) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-foreground flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#DFA642]" />
            <span>Mes Cours · {DAYS.find((d) => d.id === selectedDay)?.full}</span>
          </h2>
          <Link
            to="/student/schedule"
            className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
          >
            <span>Semaine complète</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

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
                  'shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5',
                  isSelected
                    ? 'bg-[#0B1F3F] text-[#DFA642] border-[#DFA642]/50 shadow-sm'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground'
                )}
              >
                <span>{day.short}</span>
                {isToday && (
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      isSelected ? 'bg-[#DFA642]' : 'bg-emerald-500'
                    )}
                  />
                )}
                {count > 0 && (
                  <span
                    className={cn(
                      'text-[10px] px-1.5 py-0.2 rounded-full font-extrabold',
                      isSelected ? 'bg-[#DFA642]/20 text-[#DFA642]' : 'bg-muted text-foreground'
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Today's Classes List */}
        {loadingSchedule ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-card border border-border animate-pulse" />
            ))}
          </div>
        ) : daySessions.length === 0 ? (
          <div className="rounded-2xl bg-card border border-border p-8 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500/80" />
            <p className="text-sm font-bold text-foreground">
              Aucun cours programmé ce {DAYS.find((d) => d.id === selectedDay)?.full}
            </p>
            <p className="text-xs text-muted-foreground">
              Profitez-en pour consulter vos supports de cours ou réviser vos modules.
            </p>
            <div className="pt-2">
              <Link
                to="/student/classroom"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 transition-colors"
              >
                <GraduationCap className="w-4 h-4" />
                <span>Ouvrir Classroom & Cours PDF</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {daySessions.map((session) => {
              const startMin = toMinutes(session.start_time);
              const endMin = toMinutes(session.end_time);
              const isLiveNow = selectedDay === todayDay && nowMinutes >= startMin - 15 && nowMinutes <= endMin;

              return (
                <div
                  key={session.id}
                  className={cn(
                    'rounded-2xl bg-card border p-4 transition-all shadow-sm',
                    isLiveNow
                      ? 'border-emerald-500/60 ring-2 ring-emerald-500/15'
                      : 'border-border'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider',
                            session.type === 'CM'
                              ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                              : session.type === 'TD'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                : 'bg-purple-500/15 text-purple-600 dark:text-purple-400'
                          )}
                        >
                          {session.type}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-foreground tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#DFA642]" />
                          {session.start_time} - {session.end_time}
                        </span>
                        {isLiveNow && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase">
                            <Sparkles className="w-3 h-3" />
                            EN COURS
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-extrabold text-foreground leading-snug">
                        {session.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-semibold text-foreground/80">
                          <MapPin className="w-3.5 h-3.5 text-rose-500" />
                          {session.room}
                        </span>
                        <span>· {session.professor}</span>
                      </div>
                    </div>

                    {isLiveNow && (
                      <Link
                        to="/attendance/scan"
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-sm transition-colors"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Pointer</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle Secondary Links */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-xs">
        <Link
          to="/student/absences"
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-semibold"
        >
          <UserX className="w-3.5 h-3.5" />
          <span>Justifier une absence</span>
        </Link>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-primary font-bold hover:underline"
        >
          <span>Tableau de bord complet</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
