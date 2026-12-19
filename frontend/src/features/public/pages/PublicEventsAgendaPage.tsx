import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Calendar, Clock, MapPin, Search, Ticket, Users } from 'lucide-react';
import api from '@shared/lib/api';

interface AgendaEvent {
  id: string;
  title: string;
  theme?: string;
  type: string;
  description?: string;
  club_name: string;
  club_logo_url: string | null;
  event_date: string;
  start_time: string;
  end_time: string;
  location: string;
  status: string;
  poster_url: string | null;
  registrations_count: number;
  checked_in_count: number;
  max_capacity: number | null;
  spots_remaining: number | null;
  registration_closed: boolean;
  checkin_token: string;
}

export const PublicEventsAgendaPage: React.FC = () => {
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    api
      .get('/public/events')
      .then((res: { data?: { data?: AgendaEvent[] } }) => setEvents(res.data?.data || []))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  const types = useMemo(
    () => Array.from(new Set(events.map((e) => e.type).filter(Boolean))),
    [events]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.club_name.toLowerCase().includes(q) ||
        (e.theme || '').toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q)
      );
    });
  }, [events, search, typeFilter]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="bg-[#0c2340] text-white border-b-4 border-amber-400">
        <div className="max-w-6xl mx-auto px-4 py-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
              ENCG Fès · USMBA · Portail Public
            </span>
            <Link
              to="/login"
              className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold border border-white/20 transition"
            >
              Espace Membre / Admin →
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Agenda Officiel des Événements ENCG Fès
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Découvrez les conférences, forums, ateliers et compétitions validés par l’établissement et réservez gratuitement votre QR Billet individuel.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un événement, un club, un thème, une salle..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm shadow-xs"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-bold"
          >
            <option value="all">Toutes les catégories</option>
            {types.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Chargement de l’agenda officiel...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">Aucun événement validé trouvé.</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((evt) => (
              <div
                key={evt.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col"
              >
                {evt.poster_url ? (
                  <img src={evt.poster_url} alt={evt.title} className="w-full h-44 object-cover" />
                ) : (
                  <div className="h-28 bg-gradient-to-br from-[#0c2340] to-[#1d4273] p-4 flex items-end justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#0c2340] text-[10px] font-black uppercase">
                      {evt.type}
                    </span>
                    {evt.club_logo_url ? (
                      <img src={evt.club_logo_url} alt={evt.club_name} className="w-10 h-10 rounded-xl bg-white p-1 object-contain" />
                    ) : (
                      <Building2 className="w-7 h-7 text-amber-300/70" />
                    )}
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                      {evt.club_name}
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                      {evt.title}
                    </h2>
                    {evt.theme && (
                      <p className="text-xs text-slate-500 line-clamp-2">{evt.theme}</p>
                    )}
                    <div className="space-y-1 pt-1 text-xs text-slate-600 dark:text-slate-300">
                      <div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-[#0c2340] dark:text-amber-400" /> {evt.event_date}</div>
                      <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#0c2340] dark:text-amber-400" /> {evt.start_time} – {evt.end_time}</div>
                      <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#0c2340] dark:text-amber-400" /> {evt.location}</div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Users className="w-3.5 h-3.5" /> {evt.registrations_count} inscrit(s)
                      </span>
                      {evt.max_capacity && (
                        <span className={evt.registration_closed ? 'text-rose-600' : 'text-emerald-600'}>
                          {evt.registration_closed ? 'Complet / Clôturé' : `${evt.spots_remaining} places`}
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/evenement/presence/${evt.checkin_token}`}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-extrabold flex items-center justify-center gap-2 transition"
                    >
                      <Ticket className="w-4 h-4" />
                      {evt.registration_closed ? 'Voir la fiche / Pointage' : 'S’inscrire & Recevoir mon QR Billet'}
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicEventsAgendaPage;
