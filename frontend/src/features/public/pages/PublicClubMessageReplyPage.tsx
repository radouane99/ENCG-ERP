import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Building2, CheckCircle2, ClipboardList, Paperclip, Send, ShieldCheck,
} from 'lucide-react';
import api from '@shared/lib/api';

interface MessageItem {
  id: string;
  sender_type: 'agent' | 'club';
  sender_name: string;
  body: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
}

interface ThreadData {
  id: string;
  club_name: string;
  club_logo_url?: string | null;
  club_slogan?: string;
  subject: string;
  kind: 'message' | 'info_request' | 'form';
  priority: 'normal' | 'urgent';
  deadline?: string | null;
  form_fields: string[];
  form_answers: Record<string, string>;
  status: 'open' | 'replied' | 'closed';
  messages: MessageItem[];
}

export const PublicClubMessageReplyPage: React.FC = () => {
  const { token } = useParams();
  const [thread, setThread] = useState<ThreadData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [senderName, setSenderName] = useState('');
  const [body, setBody] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [attachment, setAttachment] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  const loadThread = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get(`/public/club-messages/${token}`);
      const d = res.data?.data as ThreadData;
      setThread(d);
      if (d?.form_answers && Object.keys(d.form_answers).length > 0) {
        setAnswers(d.form_answers);
      }
    } catch {
      setError('Lien introuvable ou expiré.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadThread();
  }, [loadThread]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !senderName.trim() || !body.trim()) return;
    setSending(true);
    setError(null);
    setSentBanner(null);
    try {
      const fd = new FormData();
      fd.append('sender_name', senderName.trim());
      fd.append('body', body.trim());
      if (thread?.form_fields?.length) {
        fd.append('form_answers', JSON.stringify(answers));
      }
      if (attachment) {
        fd.append('attachment', attachment);
      }
      const res = await api.post(`/public/club-messages/${token}/reply`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSentBanner(res.data?.message || 'Réponse envoyée avec succès !');
      setBody('');
      setAttachment(null);
      await loadThread();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'Impossible d’envoyer votre réponse.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 flex flex-col items-center justify-center">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#0c2340] via-amber-500 to-emerald-600" />
        <div className="bg-[#0c2340] text-white p-6">
          <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
            ENCG Fès · Service Communication ⇄ Espace Club
          </div>
          {loading ? (
            <div className="text-sm py-3">Chargement de la demande...</div>
          ) : thread ? (
            <div className="flex items-center gap-3.5 mt-2">
              <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center overflow-hidden shrink-0">
                {thread.club_logo_url ? (
                  <img src={thread.club_logo_url} alt={thread.club_name} className="w-full h-full object-contain bg-white p-1" />
                ) : (
                  <Building2 className="w-6 h-6 text-amber-300" />
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-amber-200">
                  {thread.club_name}
                  {thread.priority === 'urgent' && <span className="ml-2 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">URGENT</span>}
                </div>
                <h1 className="text-lg font-extrabold leading-snug">{thread.subject}</h1>
                {thread.deadline && (
                  <div className="text-[11px] text-slate-300">Date limite de réponse : <strong>{thread.deadline}</strong></div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-sm text-rose-300 py-3">{error}</div>
          )}
        </div>

        {thread && (
          <div className="p-6 space-y-5">
            {/* Conversation history */}
            <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
              {thread.messages.map((m) => {
                const isAgent = m.sender_type === 'agent';
                return (
                  <div key={m.id} className={`flex ${isAgent ? 'justify-start' : 'justify-end'}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                        isAgent
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-bl-sm'
                          : 'bg-[#0c2340] text-white rounded-br-sm'
                      }`}
                    >
                      <div className={`text-[10px] font-bold ${isAgent ? 'text-sky-700 dark:text-sky-300' : 'text-amber-300'}`}>
                        {m.sender_name}
                      </div>
                      <div className="whitespace-pre-wrap leading-relaxed">{m.body}</div>
                      {m.attachment_url && (
                        <a
                          href={m.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 mt-1 px-2 py-1 rounded-lg bg-white/15 underline text-[11px] font-bold"
                        >
                          <Paperclip className="w-3 h-3" /> {m.attachment_name || 'Fichier joint'}
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {sentBanner && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> {sentBanner}
              </div>
            )}
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">{error}</div>
            )}

            {thread.status === 'closed' ? (
              <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-center text-xs font-bold text-slate-500">
                Cette demande a été clôturée par le Service Communication ENCG Fès.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                {thread.form_fields.length > 0 && (
                  <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 p-4 space-y-3">
                    <div className="text-xs font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                      <ClipboardList className="w-4 h-4" /> Formulaire à compléter par le Club
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {thread.form_fields.map((field) => (
                        <div key={field}>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">{field}</label>
                          <input
                            value={answers[field] || ''}
                            onChange={(e) => setAnswers({ ...answers, [field]: e.target.value })}
                            placeholder="Votre réponse..."
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Votre Nom &amp; Fonction au sein du Club *
                  </label>
                  <input
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Ex: Youssef Alami — Président du Club"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Votre Réponse à l’Agent Communication *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Écrivez votre réponse ou vos précisions ici..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
                    {attachment ? attachment.name : 'Joindre un fichier (PDF / Photo / Excel)'}
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                      className="hidden"
                      onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md transition disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" /> {sending ? 'Envoi...' : 'Envoyer la Réponse'}
                  </button>
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5" /> Liaison directe sécurisée · Service Communication ENCG Fès
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicClubMessageReplyPage;
