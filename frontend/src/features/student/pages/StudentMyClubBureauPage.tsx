import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar, ClipboardList, ExternalLink, Image as ImageIcon, MapPin,
  MessageSquare, Package, Plus, RefreshCw, Send, Sparkles, Trophy,
  Upload, UserPlus, Wallet, X,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import type {
  ClubActivity, ClubApplication, ClubEquipmentItem, ClubMessageThread, ClubStat,
} from '@features/admin/components/clubs/ClubTypes';

interface MyClubPayload {
  is_president: boolean;
  club?: ClubStat;
  activities?: ClubActivity[];
  applications?: ClubApplication[];
  threads?: ClubMessageThread[];
  equipment?: ClubEquipmentItem[];
}

export const StudentMyClubBureauPage: React.FC = () => {
  const [data, setData] = useState<MyClubPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'activities' | 'messages' | 'applications'>('activities');
  const [showNewAct, setShowNewAct] = useState(false);
  const [saving, setSaving] = useState(false);
  const [replyBodies, setReplyBodies] = useState<Record<string, string>>({});
  const [formAnswers, setFormAnswers] = useState<Record<string, Record<string, string>>>({});

  const [actForm, setActForm] = useState({
    title: '',
    type: 'Conférence / Séminaire',
    event_date: new Date().toISOString().slice(0, 10),
    start_time: '14:00',
    end_time: '18:00',
    location: 'Amphithéâtre A',
    expected_participants: 100,
    estimated_budget_dh: 3000,
    sponsors: '',
  });

  const loadMyClub = useCallback(async () => {
    try {
      const res = await api.get('/student/clubs/my-club');
      setData(res.data?.data as MyClubPayload);
    } catch {
      toast.error('Impossible de charger votre Espace Bureau de Club.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMyClub();
  }, [loadMyClub]);

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.club) return;
    setSaving(true);
    try {
      await api.post('/student/clubs/activities', { ...actForm, club_id: data.club.id });
      toast.success('Demande transmise à l’Agent Communication !');
      setShowNewAct(false);
      setActForm((f) => ({ ...f, title: '', sponsors: '' }));
      await loadMyClub();
    } catch {
      toast.error('Impossible d’envoyer la demande.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPoster = async (activityId: string, file: File) => {
    try {
      const fd = new FormData();
      fd.append('poster', file);
      await api.post(`/student/clubs/my-club/activities/${activityId}/poster`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Affiche transmise pour validation !');
      await loadMyClub();
    } catch {
      toast.error('Échec upload affiche.');
    }
  };

  const handleReplyThread = async (thr: ClubMessageThread) => {
    const body = (replyBodies[thr.id] || '').trim();
    if (!body) return;
    setSaving(true);
    try {
      await api.post(`/student/clubs/my-club/messages/${thr.id}/reply`, {
        body,
        form_answers: formAnswers[thr.id] || thr.form_answers || {},
      });
      setReplyBodies((p) => ({ ...p, [thr.id]: '' }));
      toast.success('Réponse envoyée à l’Agent Communication !');
      await loadMyClub();
    } catch {
      toast.error('Échec d’envoi de la réponse.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-sm text-slate-500">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Chargement de votre Espace Club...
      </div>
    );
  }

  if (!data?.is_president || !data.club) {
    return (
      <div className="max-w-2xl mx-auto p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-3 shadow-sm">
        <Sparkles className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Espace Bureau de Club ENCG Fès</h2>
        <p className="text-xs text-slate-500">
          Cet espace est réservé aux Présidents de Clubs enregistrés par le Service Communication. Vous pouvez découvrir et rejoindre les clubs sur la vitrine officielle.
        </p>
        <a
          href="/clubs-encg"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Découvrir les Clubs ENCG Fès
        </a>
      </div>
    );
  }

  const { club, activities = [], applications = [], threads = [], equipment = [] } = data;

  return (
    <div className="space-y-6 pb-10">
      {/* Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0c2340] to-[#163a69] text-white p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-bold uppercase">
            <Trophy className="w-3.5 h-3.5" /> Espace Bureau · Rang #{club.rank} ({club.activity_score} pts)
          </span>
          <h1 className="text-2xl font-extrabold mt-2">{club.name}</h1>
          {club.slogan && <p className="text-xs italic text-amber-200 mt-0.5">« {club.slogan} »</p>}
        </div>
        <button
          type="button"
          onClick={() => setShowNewAct(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold shadow transition"
        >
          <Plus className="w-4 h-4" /> Demander une Activité
        </button>
      </div>

      {/* Quick KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between"><span>Budget Restant</span><Wallet className="w-4 h-4 text-emerald-500" /></div>
          <div className="text-xl font-extrabold mt-1">{club.remaining_budget_dh.toLocaleString('fr-FR')} DH</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between"><span>Activités</span><Calendar className="w-4 h-4 text-sky-500" /></div>
          <div className="text-xl font-extrabold mt-1">{activities.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between"><span>Messages Agent</span><MessageSquare className="w-4 h-4 text-indigo-500" /></div>
          <div className="text-xl font-extrabold mt-1">{threads.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 flex items-center justify-between"><span>Matériel Emprunté</span><Package className="w-4 h-4 text-amber-500" /></div>
          <div className="text-xl font-extrabold mt-1">{equipment.length}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'activities' as const, label: `Mes Activités & Affiches (${activities.length})`, icon: Calendar },
          { id: 'messages' as const, label: `Messages & Formulaires Agent (${threads.length})`, icon: MessageSquare },
          { id: 'applications' as const, label: `Candidatures Recrutement (${applications.length})`, icon: UserPlus },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[#0c2340] text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ACTIVITIES */}
      {tab === 'activities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activities.map((act) => (
            <div key={act.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 uppercase">{act.status}</span>
                  <h3 className="font-bold text-sm mt-1">{act.title}</h3>
                  <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span>{act.event_date}</span>
                    <span className="inline-flex items-center gap-0.5"><MapPin className="w-3 h-3" /> {act.location}</span>
                  </div>
                </div>
              </div>
              {act.poster_feedback && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs">
                  <strong>Remarque Affiche :</strong> {act.poster_feedback}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" />
                  <ImageIcon className="w-3.5 h-3.5" /> Soumettre Affiche
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadPoster(act.id, f);
                    }}
                  />
                </label>
                {act.checkin_url && (
                  <a href={act.checkin_url} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1">
                    <ExternalLink className="w-3.5 h-3.5" /> Page Pointage QR ({act.checked_in_count})
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: MESSAGES & FORMS FROM AGENT */}
      {tab === 'messages' && (
        <div className="space-y-4">
          {threads.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              Aucun message ou formulaire reçu du Service Communication pour le moment.
            </div>
          ) : (
            threads.map((thr) => (
              <div key={thr.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">{thr.subject}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">{thr.status}</span>
                </div>
                <div className="space-y-2">
                  {thr.messages.map((m) => (
                    <div key={m.id} className={`p-3 rounded-xl text-xs ${m.sender_type === 'agent' ? 'bg-slate-100 dark:bg-slate-800' : 'bg-[#0c2340] text-white'}`}>
                      <div className="text-[10px] font-bold opacity-75">{m.sender_name}</div>
                      <div className="mt-0.5">{m.body}</div>
                    </div>
                  ))}
                </div>

                {thr.form_fields.length > 0 && (
                  <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1">
                      <ClipboardList className="w-3.5 h-3.5" /> Champs du formulaire
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {thr.form_fields.map((field) => (
                        <div key={field}>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{field}</label>
                          <input
                            value={formAnswers[thr.id]?.[field] ?? thr.form_answers?.[field] ?? ''}
                            onChange={(e) => setFormAnswers((prev) => ({
                              ...prev,
                              [thr.id]: { ...(prev[thr.id] || thr.form_answers || {}), [field]: e.target.value },
                            }))}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {thr.status !== 'closed' && (
                  <div className="flex gap-2">
                    <input
                      value={replyBodies[thr.id] || ''}
                      onChange={(e) => setReplyBodies((p) => ({ ...p, [thr.id]: e.target.value }))}
                      placeholder="Répondre directement à l’Agent Communication..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleReplyThread(thr)}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      <Send className="w-3.5 h-3.5" /> Envoyer
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: APPLICATIONS */}
      {tab === 'applications' && (
        <div className="space-y-2.5">
          {applications.map((app) => (
            <div key={app.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">{app.full_name} ({app.cne})</div>
                <div className="text-slate-500">{app.filiere} · Pôle : <strong>{app.pole}</strong> · {app.phone}</div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] uppercase">{app.status}</span>
            </div>
          ))}
        </div>
      )}

      {/* New Activity Modal */}
      {showNewAct && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateActivity} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="font-bold text-sm">Nouvelle Demande d’Activité — {club.name}</h3>
              <button type="button" onClick={() => setShowNewAct(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required value={actForm.title} onChange={(e) => setActForm({ ...actForm, title: e.target.value })} placeholder="Titre de l’événement *" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input required type="date" value={actForm.event_date} onChange={(e) => setActForm({ ...actForm, event_date: e.target.value })} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs" />
              <input required value={actForm.location} onChange={(e) => setActForm({ ...actForm, location: e.target.value })} placeholder="Lieu / Amphi *" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={0} value={actForm.expected_participants} onChange={(e) => setActForm({ ...actForm, expected_participants: Number(e.target.value) })} placeholder="Participants attendus" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs" />
              <input type="number" min={0} value={actForm.estimated_budget_dh} onChange={(e) => setActForm({ ...actForm, estimated_budget_dh: Number(e.target.value) })} placeholder="Budget estimé (DH)" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs" />
            </div>
            <input value={actForm.sponsors} onChange={(e) => setActForm({ ...actForm, sponsors: e.target.value })} placeholder="Sponsors (optionnel)" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewAct(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">Annuler</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold">Soumettre à l’Agent</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default StudentMyClubBureauPage;
