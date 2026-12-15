import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Building2, Calendar, CheckCircle2, Download, MapPin, Palette, Send,
  Sparkles, Star, Trophy, Users, Vote, X,
} from 'lucide-react';
import api from '@shared/lib/api';

interface PublicClub {
  id: number;
  rank: number;
  name: string;
  category: string;
  slogan: string;
  description: string;
  logo_url: string | null;
  accent_color: string;
  president_name: string;
  instagram_url: string;
  linkedin_url: string;
  members_count: number;
  activities_completed: number;
  total_participants: number;
  avg_rating: number;
  award_votes?: number;
  award_score?: number;
  photos: Array<{ id: string; url: string; caption?: string }>;
}

interface UpcomingEvent {
  id: string;
  title: string;
  club_name: string;
  event_date: string;
  start_time: string;
  location: string;
  poster_url: string | null;
  checkin_url: string | null;
}

const POLES = [
  'Événementiel & Organisation',
  'Sponsoring & Relations Entreprises',
  'Communication, Design & Médias',
  'Logistique & Accueil',
  'Trésorerie & Finance',
  'Rédaction & Contenu',
];

export const PublicClubsShowcasePage: React.FC = () => {
  const [clubs, setClubs] = useState<PublicClub[]>([]);
  const [events, setEvents] = useState<UpcomingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [genreFilter, setGenreFilter] = useState('Tous');
  const [applyingClub, setApplyingClub] = useState<PublicClub | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [voteClubId, setVoteClubId] = useState<number>(0);
  const [voteCne, setVoteCne] = useState('');
  const [voteMsg, setVoteMsg] = useState<string | null>(null);
  const [voteErr, setVoteErr] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    cne: '',
    email: '',
    phone: '',
    filiere: '',
    pole: POLES[0],
    motivation: '',
  });

  useEffect(() => {
    api
      .get('/public/clubs')
      .then((res: { data?: { data?: { clubs?: PublicClub[]; upcoming_events?: UpcomingEvent[] } } }) => {
        const loadedClubs = res.data?.data?.clubs || [];
        setClubs(loadedClubs);
        if (loadedClubs.length > 0) setVoteClubId(loadedClubs[0].id);
        setEvents(res.data?.data?.upcoming_events || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const genres = useMemo(
    () => ['Tous', ...Array.from(new Set(clubs.map((c) => c.category).filter(Boolean)))],
    [clubs]
  );

  const filteredClubs = useMemo(
    () => (genreFilter === 'Tous' ? clubs : clubs.filter((c) => c.category === genreFilter)),
    [clubs, genreFilter]
  );

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingClub) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await api.post(`/public/clubs/${applyingClub.id}/apply`, form);
      setSubmittedMsg(res.data?.message || 'Candidature envoyée avec succès !');
      setForm({ full_name: '', cne: '', email: '', phone: '', filiere: '', pole: POLES[0], motivation: '' });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(msg || 'Impossible d’envoyer votre candidature.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="bg-[#0c2340] text-white border-b-4 border-amber-400">
        <div className="max-w-6xl mx-auto px-4 py-8 space-y-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" /> Portail ENCG Fès
            </Link>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
              USMBA · Vie Associative
            </span>
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[11px] font-bold uppercase">
              <Sparkles className="w-3.5 h-3.5" /> Campagne d’Intégration &amp; Clubs Étudiants
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold mt-2 tracking-tight">
              Les Clubs Officiels de l’ENCG Fès
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Découvrez nos clubs agréés, leurs événements phares et postulez en ligne en 30 secondes pour rejoindre le pôle de votre choix.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {/* Genre Filters */}
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenreFilter(g)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                genreFilter === g
                  ? 'bg-[#0c2340] text-white shadow'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {/* Clubs Grid */}
        {loading ? (
          <div className="text-center py-12 text-sm text-slate-500">Chargement des clubs ENCG Fès...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredClubs.map((club) => (
              <div
                key={club.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="h-2.5" style={{ backgroundColor: club.accent_color || '#0c2340' }} />
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                      {club.logo_url ? (
                        <img src={club.logo_url} alt={club.name} className="w-full h-full object-contain p-1" />
                      ) : (
                        <Building2 className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                          {club.category}
                        </span>
                        {club.rank <= 3 && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            <Trophy className="w-2.5 h-2.5" /> Top #{club.rank}
                          </span>
                        )}
                      </div>
                      <h2 className="font-extrabold text-sm text-slate-900 dark:text-white mt-1 leading-snug">
                        {club.name}
                      </h2>
                      {club.slogan && (
                        <p className="text-[11px] italic text-slate-500 mt-0.5">« {club.slogan} »</p>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 flex-1">
                    {club.description || 'Club officiel agréé à l’ENCG Fès — USMBA.'}
                  </p>

                  {club.photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {club.photos.slice(0, 3).map((ph) => (
                        <img key={ph.id} src={ph.url} alt="" className="w-full h-16 object-cover rounded-lg" />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {club.members_count} membres</span>
                    <span>{club.activities_completed} évén.</span>
                    {club.avg_rating > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> {club.avg_rating}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => { setApplyingClub(club); setSubmittedMsg(null); setErrorMsg(null); }}
                    className="w-full py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-extrabold transition inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Postuler / Rejoindre ce Club
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Upcoming Events */}
        {events.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-500" /> Prochains Événements &amp; Forums
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {events.map((ev) => (
                <div key={ev.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 shadow-sm">
                  <div className="text-[10px] font-bold uppercase text-amber-600">{ev.club_name}</div>
                  <div className="font-bold text-sm leading-snug">{ev.title}</div>
                  <div className="text-[11px] text-slate-500 space-y-0.5">
                    <div className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {ev.event_date} · {ev.start_time}</div>
                    <div className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {ev.location}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ENCG Fès Club Awards (Student Vote by CNE) + Kit Charte Graphique */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-gradient-to-br from-[#0c2340] to-[#163a69] text-white rounded-2xl p-6 space-y-4 shadow-lg">
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold uppercase">
                <Trophy className="w-3 h-3" /> ENCG Fès Club Awards
              </span>
              <h2 className="text-lg font-extrabold mt-1">Votez pour le Meilleur Club de l’Année</h2>
              <p className="text-xs text-slate-300">
                1 seul vote par CNE (compte pour 40 % de la note finale, combiné à 60 % d’activité réelle).
              </p>
            </div>

            {voteMsg ? (
              <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> {voteMsg}
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!voteClubId || !voteCne.trim()) return;
                  setVoting(true);
                  setVoteErr(null);
                  try {
                    const res = await api.post('/public/clubs/awards/vote', {
                      club_id: voteClubId,
                      voter_cne: voteCne.trim(),
                    });
                    setVoteMsg(res.data?.message || 'Vote enregistré !');
                  } catch (err: unknown) {
                    const m = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                    setVoteErr(m || 'Vote impossible.');
                  } finally {
                    setVoting(false);
                  }
                }}
                className="space-y-2.5"
              >
                {voteErr && <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-200 text-xs font-semibold">{voteErr}</div>}
                <select
                  value={voteClubId}
                  onChange={(e) => setVoteClubId(Number(e.target.value))}
                  className="w-full rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-xs font-bold text-white"
                >
                  {clubs.map((c) => (
                    <option key={c.id} value={c.id} className="text-slate-900">
                      {c.name} ({c.award_votes || 0} votes)
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    required
                    value={voteCne}
                    onChange={(e) => setVoteCne(e.target.value)}
                    placeholder="Votre Code Massar / CNE (ex: N134567890)"
                    className="flex-1 rounded-xl bg-white/10 border border-white/20 px-3 py-2 text-xs text-white placeholder:text-slate-300 uppercase"
                  />
                  <button
                    type="submit"
                    disabled={voting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold disabled:opacity-50"
                  >
                    <Vote className="w-4 h-4" /> Voter
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 text-[10px] font-bold uppercase">
                <Palette className="w-3 h-3" /> Kit Officiel Clubs ENCG Fès
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                Charte Graphique &amp; Logos Officiels HD
              </h2>
              <p className="text-xs text-slate-500">
                Téléchargez les logos officiels transparents à utiliser obligatoirement sur vos affiches avant validation.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href="/images/encg-fes-logo.png"
                download
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5 text-amber-600" /> Logo ENCG Fès (PNG)
              </a>
              <a
                href="/images/royaume-maroc-mesrsi.png"
                download
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" /> Logo MESRSI (PNG)
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded-full bg-[#0C2340] border" /> Bleu ENCG #0C2340</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded-full bg-[#C59B27] border" /> Or Fassi #C59B27</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-4 h-4 rounded-full bg-[#047857] border" /> Vert État #047857</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recruitment Modal */}
      {applyingClub && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-600">Recrutement Club ENCG Fès</div>
                <h3 className="font-bold text-base">{applyingClub.name}</h3>
              </div>
              <button type="button" onClick={() => setApplyingClub(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedMsg ? (
              <div className="text-center py-4 space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">{submittedMsg}</p>
                <button
                  type="button"
                  onClick={() => setApplyingClub(null)}
                  className="px-5 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-3">
                {errorMsg && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{errorMsg}</div>}
                <div>
                  <label className="block text-xs font-bold mb-1">Nom &amp; Prénom *</label>
                  <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">Code Massar / CNE *</label>
                    <input required value={form.cne} onChange={(e) => setForm({ ...form, cne: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm uppercase" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Téléphone (WhatsApp) *</label>
                    <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="06..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Email *</label>
                  <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">Niveau / Filière *</label>
                    <input required value={form.filiere} onChange={(e) => setForm({ ...form, filiere: e.target.value })} placeholder="Ex: S2 TC / S6 GFC" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Pôle souhaité *</label>
                    <select value={form.pole} onChange={(e) => setForm({ ...form, pole: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs">
                      {POLES.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Pourquoi rejoindre ce club ?</label>
                  <textarea rows={2} value={form.motivation} onChange={(e) => setForm({ ...form, motivation: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs" />
                </div>
                <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50">
                  {submitting ? 'Envoi...' : 'Envoyer ma Candidature'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PublicClubsShowcasePage;
