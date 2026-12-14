import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { ClubActivity, ClubConflict } from './ClubTypes';

interface Props {
  activities: ClubActivity[];
  conflicts: ClubConflict[];
  onSelectActivity: (act: ClubActivity) => void;
}

const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];
const DAY_HEADERS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export const ClubCalendarTab: React.FC<Props> = ({ activities, conflicts, onSelectActivity }) => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const conflictDates = useMemo(() => new Set(conflicts.map((c) => c.date)), [conflicts]);

  const activitiesByDate = useMemo(() => {
    const map: Record<string, ClubActivity[]> = {};
    for (const act of activities) {
      if (!act.event_date || act.status === 'rejected') continue;
      if (!map[act.event_date]) map[act.event_date] = [];
      map[act.event_date].push(act);
    }
    return map;
  }, [activities]);

  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const list: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startOffset; i++) list.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      list.push({ day: d, iso: `${year}-${mStr}-${dStr}` });
    }
    return list;
  }, [year, month]);

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  };

  return (
    <div className="space-y-4">
      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {conflicts.length} Alerte(s) Anti-Conflit détectée(s) sur l’Agenda Campus
          </div>
          <ul className="space-y-1 text-xs text-rose-700 dark:text-rose-200">
            {conflicts.map((c) => (
              <li key={c.id} className="flex items-start gap-2">
                <span className={`mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                  c.severity === 'high' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'
                }`}>
                  {c.type === 'exam_period' ? 'Examens' : c.type === 'same_room' ? 'Même Salle' : 'Même Jour'}
                </span>
                <span>{c.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0c2340] dark:text-amber-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Agenda Campus Anti-Conflit — {MONTH_NAMES[month]} {year}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevMonth}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => { setYear(now.getFullYear()); setMonth(now.getMonth()); }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Aujourd’hui
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center mb-1.5">
          {DAY_HEADERS.map((d) => (
            <div key={d} className="text-[11px] font-bold uppercase text-slate-500 py-1">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell, idx) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty-${idx}`} className="min-h-[84px] rounded-xl bg-slate-50/50 dark:bg-slate-800/30" />;
            }
            const dayActs = activitiesByDate[cell.iso] || [];
            const hasConflict = conflictDates.has(cell.iso);
            return (
              <div
                key={cell.iso}
                className={`min-h-[88px] rounded-xl border p-1.5 flex flex-col gap-1 transition ${
                  hasConflict
                    ? 'border-rose-400 bg-rose-50/50 dark:bg-rose-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{cell.day}</span>
                  {hasConflict && (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  )}
                </div>
                <div className="space-y-1 overflow-y-auto max-h-[72px]">
                  {dayActs.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => onSelectActivity(act)}
                      className={`w-full text-left px-1.5 py-1 rounded-lg text-[10px] font-semibold leading-tight truncate transition ${
                        act.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                          : act.status === 'approved'
                            ? 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200'
                            : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                      }`}
                      title={`${act.title} — ${act.club_name} (${act.location})`}
                    >
                      <div className="truncate">{act.title}</div>
                      <div className="flex items-center gap-0.5 text-[9px] opacity-80 truncate">
                        <MapPin className="w-2.5 h-2.5 shrink-0" /> {act.location}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
