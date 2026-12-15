import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Sparkles, Trophy, Users } from 'lucide-react';
import api from '@shared/lib/api';

interface TvEvent {
  id: string;
  title: string;
  club_name: string;
  club_logo_url: string | null;
  event_date: string;
  start_time: string;
  location: string;
  poster_url: string | null;
  checkin_url: string | null;
  participants_count: number;
}

interface TvClub {
  id: number;
  name: string;
  category: string;
  logo_url: string | null;
  activity_score: number;
  award_score: number;
  award_votes: number;
}

interface TvData {
  events: TvEvent[];
  top_clubs: TvClub[];
  awards_top: TvClub[];
  total_votes: number;
}

export const PublicCampusTvDisplayPage: React.FC = () => {
  const [data, setData] = useState<TvData | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const fetchTv = () => {
      api
        .get('/public/campus-tv')
        .then((res: { data?: { data?: TvData } }) => setData(res.data?.data ?? null))
        .catch(() => {});
    };
    fetchTv();
    const refreshId = window.setInterval(fetchTv, 60000);
    const clockId = window.setInterval(() => setClock(new Date()), 1000);
    return () => {
      window.clearInterval(refreshId);
      window.clearInterval(clockId);
    };
  }, []);

  const events = data?.events || [];

  useEffect(() => {
    if (events.length <= 1) return;
    const rotId = window.setInterval(() => {
      setSlideIdx((i) => (i + 1) % events.length);
    }, 8000);
    return () => window.clearInterval(rotId);
  }, [events.length]);

  const activeEvent = events[slideIdx] || null;
  const clubsUrl = `${window.location.origin}/clubs-encg`;
  const clubsQr = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(clubsUrl)}`;
  const eventQr = activeEvent?.checkin_url
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(activeEvent.checkin_url)}`
    : clubsQr;

  return (
    <div className="min-h-screen bg-[#061224] text-white flex flex-col overflow-hidden">
      {/* Top Zellige Ribbon */}
      <div className="h-2 bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400" />

      {/* Header */}
      <header className="px-8 py-4 bg-[#0b1f3b] border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="px-3.5 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-extrabold uppercase tracking-widest">
            ENCG Fès · USMBA
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Affichage Dynamique — Vie Associative &amp; Clubs</h1>
            <p className="text-xs text-slate-400">Événements officiels validés · Classement Clubs · Club Awards</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-mono font-extrabold text-amber-300">
            {clock.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div className="text-xs text-slate-400 capitalize">
            {clock.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
        </div>
      </header>

      {/* Main 16:9 Stage */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
        {/* Left 8 cols: Auto-rotating Featured Event & Approved Poster */}
        <section className="lg:col-span-8 bg-gradient-to-br from-[#0e2647] to-[#0a1b33] rounded-3xl border border-white/10 p-7 flex flex-col justify-between shadow-2xl">
          {activeEvent ? (
            <>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold uppercase">
                  <Sparkles className="w-3.5 h-3.5" /> Événement Officiel ENCG Fès
                </span>
                {events.length > 1 && (
                  <div className="flex gap-1.5">
                    {events.map((ev, i) => (
                      <span
                        key={ev.id}
                        className={`h-2 rounded-full transition-all ${i === slideIdx ? 'w-8 bg-amber-400' : 'w-2 bg-white/25'}`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center my-6">
                <div className="md:col-span-7 space-y-4">
                  <div className="text-sm font-bold uppercase tracking-wider text-amber-300">
                    {activeEvent.club_name}
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-black leading-tight">
                    {activeEvent.title}
                  </h2>
                  <div className="space-y-2 text-base text-slate-200">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="w-5 h-5 text-amber-400" />
                      <span>{activeEvent.event_date} · {activeEvent.start_time}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-5 h-5 text-amber-400" />
                      <span>{activeEvent.location}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Users className="w-5 h-5 text-emerald-400" />
                      <span>{activeEvent.participants_count} participant(s) enregistré(s)</span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-5 flex flex-col items-center justify-center gap-3">
                  {activeEvent.poster_url ? (
                    <img
                      src={activeEvent.poster_url}
                      alt={activeEvent.title}
                      className="max-h-72 rounded-2xl shadow-2xl border-2 border-amber-400/40 object-contain"
                    />
                  ) : (
                    <div className="bg-white p-3 rounded-2xl shadow-2xl">
                      <img src={eventQr} alt="QR Événement" className="w-44 h-44" />
                    </div>
                  )}
                  <div className="text-xs font-bold text-amber-200 text-center">
                    Scannez pour pointer &amp; obtenir votre Attestation PDF
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-400 flex items-center justify-between border-t border-white/10 pt-3">
                <span>Service Communication &amp; Vie Associative — ENCG Fès</span>
                <span>Rotation automatique ({slideIdx + 1} / {events.length})</span>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
              <Sparkles className="w-14 h-14 text-amber-400" />
              <h2 className="text-3xl font-extrabold">Bienvenue à l’ENCG Fès — Vie Associative</h2>
              <p className="text-slate-300 max-w-md text-sm">
                Scannez le QR Code à droite pour découvrir tous les clubs officiels, postuler ou voter aux ENCG Fès Club Awards.
              </p>
            </div>
          )}
        </section>

        {/* Right 4 cols: Top 3 Clubs + Giant QR Showcase */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          <div className="bg-[#0e2647] rounded-3xl border border-white/10 p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <Trophy className="w-4 h-4" /> Top 3 Clubs Actifs
              </h3>
              <span className="text-[11px] text-slate-400">{data?.total_votes ?? 0} votes Awards</span>
            </div>
            <div className="space-y-2.5">
              {(data?.top_clubs || []).map((c, idx) => (
                <div key={c.id} className="flex items-center justify-between bg-white/5 rounded-2xl px-4 py-3 border border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                      idx === 0 ? 'bg-amber-400 text-[#0c2340]' : idx === 1 ? 'bg-slate-200 text-slate-900' : 'bg-amber-700 text-white'
                    }`}>
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{c.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{c.category}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-amber-300 text-sm">{c.activity_score} pts</div>
                    <div className="text-[10px] text-emerald-300">{c.award_votes || 0} votes</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-amber-400 to-amber-500 text-[#0c2340] rounded-3xl p-5 flex items-center gap-4 shadow-xl">
            <div className="bg-white p-2 rounded-2xl shrink-0 shadow">
              <img src={clubsQr} alt="QR Vitrine Clubs" className="w-24 h-24" />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider">Scannez avec votre téléphone</div>
              <div className="text-base font-black leading-tight mt-0.5">Rejoindre un Club &amp; Voter Club Awards</div>
              <div className="text-xs font-semibold opacity-80 mt-1">/clubs-encg</div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};

export default PublicCampusTvDisplayPage;
