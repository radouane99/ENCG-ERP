import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Award, Building2, Calendar, CheckCircle2, MapPin, QrCode, ShieldCheck, Star, Ticket, Users } from 'lucide-react';
import api from '@shared/lib/api';

interface PublicEventInfo {
  id: string;
  title: string;
  theme?: string;
  description?: string;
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
  registrations_count?: number;
  max_capacity?: number | null;
  spots_remaining?: number | null;
  registration_deadline?: string | null;
  registration_closed?: boolean;
  registration_closed_reason?: string | null;
  is_open: boolean;
}

interface RegisteredTicket {
  ticket_code: string;
  full_name: string;
  email: string;
  qr_data_uri: string;
}

export const PublicClubEventCheckinPage: React.FC = () => {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const isDirectSurvey = searchParams.get('survey') === '1';
  const [eventInfo, setEventInfo] = useState<PublicEventInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<'checkin' | 'register'>('register');
  const [registeredTicket, setRegisteredTicket] = useState<RegisteredTicket | null>(null);
  const [checkedInRef, setCheckedInRef] = useState<string | null>(null);
  const [checkedInName, setCheckedInName] = useState('');
  const [rating, setRating] = useState(5);
  const [organizationRating, setOrganizationRating] = useState(5);
  const [contentRating, setContentRating] = useState(5);
  const [speakersRating, setSpeakersRating] = useState(5);
  const [welcomeRating, setWelcomeRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    cne_or_cin: '',
    email: '',
    phone: '',
    institution_or_org: 'ENCG Fès',
    filiere_or_org: '',
    attendee_type: 'student' as 'student' | 'external',
    participant_status: 'student' as 'student' | 'professor' | 'researcher' | 'professional' | 'partner' | 'other',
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
      if (mode === 'register') {
        const res = await api.post(`/public/club-events/${token}/register`, {
          full_name: form.full_name,
          cne_or_cin: form.cne_or_cin,
          institution_or_org: form.institution_or_org,
          participant_status: form.participant_status,
          filiere_or_dept: form.filiere_or_org,
          email: form.email,
          phone: form.phone,
          consent_loi_09_08: true,
        });
        const d = res.data?.data;
        if (d?.ticket_code) {
          setRegisteredTicket({
            ticket_code: d.ticket_code,
            full_name: d.full_name || form.full_name,
            email: d.email || form.email,
            qr_data_uri: d.qr_data_uri || '',
          });
        }
      } else {
        const res = await api.post(`/public/club-events/${token}/checkin`, form);
        const ref = res.data?.data?.ref;
        setCheckedInRef(ref);
        setCheckedInName(res.data?.data?.full_name || form.full_name);
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'Impossible de finaliser votre demande. Vérifiez vos informations.');
    } finally {
      setSubmitting(false);
    }
  };

  const apiBase = (api.defaults.baseURL || '/api').replace(/\/$/, '');
  const certUrl = token && checkedInRef
    ? `${apiBase}/public/club-events/${token}/certificate-pdf?ref=${encodeURIComponent(checkedInRef)}`
    : null;

  const submitDetailedFeedback = async () => {
    if (!token) return;
    setFeedbackSending(true);
    try {
      await api.post(`/public/club-events/${token}/feedback`, {
        rating,
        organization_rating: organizationRating,
        content_rating: contentRating,
        speakers_rating: speakersRating,
        welcome_rating: welcomeRating,
        comment: feedbackComment,
        attendee_ref: checkedInRef || '',
      });
      setFeedbackSent(true);
    } catch {
      // Non-blocking
    } finally {
      setFeedbackSending(false);
    }
  };

  const surveyCriteria: Array<{ label: string; value: number; setter: (v: number) => void }> = [
    { label: 'Qualité de l’organisation', value: organizationRating, setter: setOrganizationRating },
    { label: 'Pertinence du contenu', value: contentRating, setter: setContentRating },
    { label: 'Qualité des interventions', value: speakersRating, setter: setSpeakersRating },
    { label: 'Conditions d’accueil', value: welcomeRating, setter: setWelcomeRating },
    { label: 'Satisfaction globale', value: rating, setter: setRating },
  ];

  const renderSurveyBlock = (standalone = false) => (
    <div className={standalone ? 'space-y-3.5 py-2 text-left' : 'mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-left space-y-3'}>
      {feedbackSent ? (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold text-center space-y-1">
          <div className="text-sm font-extrabold">Merci pour votre évaluation ({rating}/5 ★) !</div>
          <div className="font-normal">Vos retours détaillés aident le club et l’ENCG Fès à améliorer les prochaines éditions.</div>
        </div>
      ) : (
        <>
          <div className="text-center">
            <div className="text-sm font-extrabold text-[#0c2340] dark:text-white">
              {standalone ? 'Questionnaire de Satisfaction' : 'Évaluez cet événement (Optionnel)'}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Notez chaque critère de 1 à 5 étoiles et partagez vos suggestions d’amélioration.
            </p>
          </div>
          <div className="space-y-2 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-3">
            {surveyCriteria.map((c) => (
              <div key={c.label} className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{c.label}</span>
                <div className="flex items-center gap-0.5 shrink-0">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => c.setter(n)}
                      className="p-0.5 transition hover:scale-110"
                      aria-label={`${c.label} : ${n} sur 5`}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= c.value ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <textarea
            rows={2}
            value={feedbackComment}
            onChange={(e) => setFeedbackComment(e.target.value)}
            placeholder="Suggestions d’amélioration, points forts ou remarques pour les prochaines éditions..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={feedbackSending}
            onClick={() => void submitDetailedFeedback()}
            className="w-full py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-extrabold disabled:opacity-50"
          >
            {feedbackSending ? 'Envoi en cours...' : `Envoyer mon Évaluation (${rating}/5 ★)`}
          </button>
        </>
      )}
    </div>
  );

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
          {registeredTicket ? (
            <div className="text-center space-y-4 py-2">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <Ticket className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Pré-inscription confirmée, {registeredTicket.full_name} !
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Présentez ce <strong>QR Code individuel</strong> à l’entrée. Une copie a été envoyée à <strong>{registeredTicket.email}</strong>.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border-2 border-dashed border-slate-300 dark:border-slate-700 inline-block">
                {registeredTicket.qr_data_uri && (
                  <img
                    src={registeredTicket.qr_data_uri}
                    alt={registeredTicket.ticket_code}
                    className="w-44 h-44 mx-auto rounded-lg bg-white p-2 shadow-sm"
                  />
                )}
                <div className="mt-2 font-mono text-sm font-black tracking-wider text-[#0c2340] dark:text-amber-300">
                  {registeredTicket.ticket_code}
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setRegisteredTicket(null);
                    setMode('checkin');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold hover:bg-[#16365f]"
                >
                  Déjà sur place ? Faire le pointage immédiat
                </button>
              </div>
            </div>
          ) : checkedInRef ? (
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

              {/* Post-Event Satisfaction Survey (§7.4 — 5 criteria + suggestions) */}
              {renderSurveyBlock(false)}
            </div>
          ) : isDirectSurvey && eventInfo ? (
            renderSurveyBlock(true)
          ) : eventInfo && eventInfo.is_open ? (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Double QR Mode Switcher (§4.1 & §4.2) */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(null); }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    mode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-[#0c2340] dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Ticket className="w-3.5 h-3.5" /> Pré-inscription (QR Billet)
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('checkin'); setError(null); }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    mode === 'checkin'
                      ? 'bg-white dark:bg-slate-900 text-[#0c2340] dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" /> Pointage Jour J
                </button>
              </div>

              {mode === 'register' && eventInfo.max_capacity && (
                <div className="flex items-center justify-between text-[11px] px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200 font-semibold">
                  <span>Inscrits : {eventInfo.registrations_count ?? 0} / {eventInfo.max_capacity}</span>
                  <span>{eventInfo.spots_remaining ?? 0} place(s) restante(s)</span>
                </div>
              )}

              {mode === 'register' && eventInfo.registration_closed && (
                <div className="p-3 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200">
                  {eventInfo.registration_closed_reason || 'Les pré-inscriptions sont clôturées pour cet événement.'}
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{error}</div>
              )}

              {mode === 'register' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Statut / Catégorie *</label>
                  <select
                    value={form.participant_status}
                    onChange={(e) => setForm({ ...form, participant_status: e.target.value as typeof form.participant_status })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                  >
                    <option value="student">Étudiant</option>
                    <option value="professor">Enseignant</option>
                    <option value="researcher">Chercheur / Doctorant</option>
                    <option value="professional">Professionnel / Entreprise</option>
                    <option value="partner">Partenaire Institutionnel</option>
                    <option value="other">Autre / Grand public</option>
                  </select>
                </div>
              ) : (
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
              )}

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

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Établissement / Organisme *</label>
                  <input
                    required
                    value={form.institution_or_org}
                    onChange={(e) => setForm({ ...form, institution_or_org: e.target.value })}
                    placeholder="Ex: ENCG Fès / USMBA / Entreprise..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {mode === 'register'
                    ? 'CNE / Code Massar ou C.I.N (optionnel)'
                    : form.attendee_type === 'student' ? 'Code Massar / CNE ou C.I.N *' : 'C.I.N *'}
                </label>
                <input
                  required={mode === 'checkin'}
                  value={form.cne_or_cin}
                  onChange={(e) => setForm({ ...form, cne_or_cin: e.target.value })}
                  placeholder={form.attendee_type === 'student' ? 'Ex: N134567890' : 'Ex: CD123456'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {mode === 'register' ? 'Filière / Département' : form.attendee_type === 'student' ? 'Filière / Niveau' : 'Organisme / Entreprise'}
                </label>
                <input
                  value={form.filiere_or_org}
                  onChange={(e) => setForm({ ...form, filiere_or_org: e.target.value })}
                  placeholder="Ex: S6 — Gestion Financière et Comptable"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email {mode === 'register' ? '* (pour recevoir le QR Billet)' : '(optionnel)'}
                  </label>
                  <input
                    type="email"
                    required={mode === 'register'}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="nom@usmba.ac.ma"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                  />
                </div>
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Téléphone (optionnel)</label>
                    <input
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="06 XX XX XX XX"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" required className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0" />
                <span>
                  J’accepte le traitement de mes données personnelles par l’ENCG Fès pour le suivi des présences et l’édition de mon attestation, conformément à la <strong>Loi n° 09-08 (CNDP)</strong>.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting || (mode === 'register' && !!eventInfo.registration_closed)}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-md transition disabled:opacity-50"
              >
                {submitting
                  ? 'Traitement en cours...'
                  : mode === 'register'
                    ? 'Confirmer ma Pré-inscription & Recevoir mon QR Billet'
                    : 'Valider ma Présence & Obtenir mon Attestation'}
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
