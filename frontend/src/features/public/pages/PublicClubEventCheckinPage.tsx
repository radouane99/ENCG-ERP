import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Award, Building2, Calendar, CheckCircle2, MapPin, ShieldCheck, Star, Users } from 'lucide-react';
import api from '@shared/lib/api';

interface PublicEventInfo {
  id: string;
  title: string;
  type: string;
  event_date: string;
  start_time: string;
  end_time: string;
  location: string;
  status: string;
  club_name: string;
  club_slogan: string;
  club_logo_url: string | null;
  checked_in_count: number;
  is_open: boolean;
}

export const PublicClubEventCheckinPage: React.FC = () => {
  const { token } = useParams();
  const [eventInfo, setEventInfo] = useState<PublicEventInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkedInRef, setCheckedInRef] = useState<string | null>(null);
  const [checkedInName, setCheckedInName] = useState('');
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    cne_or_cin: '',
    email: '',
    filiere_or_org: '',
    attendee_type: 'student' as 'student' | 'external',
  });

  useEffect(() => {
    if (!token) return;
    api
      .get(`/public/club-events/${token}`)
      .then((res: { data?: { data?: PublicEventInfo } }) => setEventInfo(res.data?.data ?? null))
      .catch(() => setError('Événement introuvable ou lien de pointage invalide.'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post(`/public/club-events/${token}/checkin`, form);
      const ref = res.data?.data?.ref;
      setCheckedInRef(ref);
      setCheckedInName(res.data?.data?.full_name || form.full_name);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'Impossible d’enregistrer votre présence. Vérifiez vos informations.');
    } finally {
      setSubmitting(false);
    }
  };

  const apiBase = (api.defaults.baseURL || '/api').replace(/\/$/, '');
  const certUrl = token && checkedInRef
    ? `${apiBase}/public/club-events/${token}/certificate-pdf?ref=${encodeURIComponent(checkedInRef)}`
    : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* ENCG Fès Zellige Top Bar */}
        <div className="h-2 bg-gradient-to-r from-[#0c2340] via-amber-500 to-emerald-600" />
        <div className="bg-[#0c2340] text-white p-6 text-center space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
            ENCG Fès · USMBA · Pointage Officiel Événement
          </div>
          {loading ? (
            <div className="text-sm py-4">Chargement de l’événement...</div>
          ) : eventInfo ? (
            <>
              <div className="flex items-center justify-center gap-2 pt-1">
                {eventInfo.club_logo_url ? (
                  <img
                    src={eventInfo.club_logo_url}
                    alt={eventInfo.club_name}
                    className="w-12 h-12 rounded-xl bg-white p-1 object-contain"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
                    <Building2 className="w-6 h-6 text-amber-300" />
                  </div>
                )}
              </div>
              <h1 className="text-xl font-extrabold leading-snug">{eventInfo.title}</h1>
              <div className="text-xs font-semibold text-amber-200">{eventInfo.club_name}</div>
              {eventInfo.club_slogan && (
                <div className="text-[11px] italic text-slate-300">« {eventInfo.club_slogan} »</div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-[11px] text-slate-200">
                <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-amber-300" /> {eventInfo.event_date} ({eventInfo.start_time})</span>
                <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-amber-300" /> {eventInfo.location}</span>
                <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-emerald-300" /> {eventInfo.checked_in_count} présent(s)</span>
              </div>
            </>
          ) : (
            <div className="text-sm text-rose-300 py-3">{error}</div>
          )}
        </div>

        <div className="p-6">
          {checkedInRef ? (
            <div className="text-center space-y-4 py-3">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Présence confirmée, {checkedInName} !
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Référence officielle : <strong className="font-mono text-slate-800 dark:text-slate-200">{checkedInRef}</strong>
                </p>
              </div>
              {certUrl && (
                <a
                  href={certUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c2340] text-sm font-extrabold shadow-md transition"
                >
                  <Award className="w-5 h-5" /> Télécharger mon Attestation de Participation (PDF)
                </a>
              )}

              {/* Post-Event Satisfaction Survey (1-5 ★) */}
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-left space-y-2.5">
                {feedbackSent ? (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold text-center">
                    Merci pour votre note ({rating}/5 ★) ! Votre avis aide le club à progresser.
                  </div>
                ) : (
                  <>
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200 text-center">
                      Évaluez cet événement (Optionnel)
                    </div>
                    <div className="flex items-center justify-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          className="p-1 transition hover:scale-110"
                        >
                          <Star
                            className={`w-7 h-7 ${
                              n <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="Un mot sur l'organisation ou les intervenants..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!token) return;
                        try {
                          await api.post(`/public/club-events/${token}/feedback`, {
                            rating,
                            comment: feedbackComment,
                            attendee_ref: checkedInRef,
                          });
                          setFeedbackSent(true);
                        } catch {
                          // Non-blocking
                        }
                      }}
                      className="w-full py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold"
                    >
                      Envoyer mon Évaluation ({rating}/5 ★)
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : eventInfo && eventInfo.is_open ? (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{error}</div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, attendee_type: 'student' })}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    form.attendee_type === 'student'
                      ? 'bg-[#0c2340] text-white border-[#0c2340]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Étudiant ENCG Fès
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, attendee_type: 'external' })}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    form.attendee_type === 'external'
                      ? 'bg-[#0c2340] text-white border-[#0c2340]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Invité Externe
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nom &amp; Prénom *</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Ex: BENALI Youssef"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {form.attendee_type === 'student' ? 'Code Massar / CNE ou C.I.N *' : 'C.I.N *'}
                </label>
                <input
                  required
                  value={form.cne_or_cin}
                  onChange={(e) => setForm({ ...form, cne_or_cin: e.target.value })}
                  placeholder={form.attendee_type === 'student' ? 'Ex: N134567890' : 'Ex: CD123456'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {form.attendee_type === 'student' ? 'Filière / Niveau' : 'Organisme / Entreprise'}
                </label>
                <input
                  value={form.filiere_or_org}
                  onChange={(e) => setForm({ ...form, filiere_or_org: e.target.value })}
                  placeholder={form.attendee_type === 'student' ? 'Ex: S6 — Gestion Financière et Comptable' : 'Ex: USMBA / Entreprise...'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Email (optionnel)</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="nom@usmba.ac.ma"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" required className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0" />
                <span>
                  J’accepte le traitement de mes données personnelles par l’ENCG Fès pour le suivi des présences et l’édition de mon attestation, conformément à la <strong>Loi n° 09-08 (CNDP)</strong>.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-md transition disabled:opacity-50"
              >
                {submitting ? 'Validation en cours...' : 'Valider ma Présence & Obtenir mon Attestation'}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Conforme CNDP · Loi 09-08 · ENCG Fès
              </div>
            </form>
          ) : !loading && eventInfo ? (
            <div className="text-center text-sm text-amber-700 bg-amber-50 rounded-xl p-4 font-semibold">
              Le pointage QR n’est pas encore ouvert pour cet événement (statut : {eventInfo.status}).
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default PublicClubEventCheckinPage;
