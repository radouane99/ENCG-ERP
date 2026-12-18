import React, { useMemo, useState } from 'react';
import {
  CheckCircle2, ClipboardList, Copy, ExternalLink, Lock, MessageSquare,
  Paperclip, Plus, Send, Trash2, X,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubMessageThread, ClubStat } from './ClubTypes';

interface Props {
  clubs: ClubStat[];
  threads: ClubMessageThread[];
  onRefresh: () => Promise<void>;
}

const THREAD_STATUS: Record<ClubMessageThread['status'], { label: string; cls: string }> = {
  open: { label: 'En attente club', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  replied: { label: 'Club a répondu ✓', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  closed: { label: 'Clôturé', cls: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
};

export const ClubMessagingTab: React.FC<Props> = ({ clubs, threads, onRefresh }) => {
  const [selectedId, setSelectedId] = useState<string | null>(threads[0]?.id || null);
  const [clubFilter, setClubFilter] = useState<number>(0);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);

  const [newForm, setNewForm] = useState({
    target_club_id: 0,
    subject: '',
    body: '',
    kind: 'info_request' as ClubMessageThread['kind'],
    priority: 'normal' as ClubMessageThread['priority'],
    deadline: '',
    form_fields: ['Nom du responsable', 'Nombre de participants prévus'],
  });
  const [newFieldInput, setNewFieldInput] = useState('');

  const filteredThreads = useMemo(() => {
    if (clubFilter === 0) return threads;
    return threads.filter((t) => t.club_id === clubFilter);
  }, [threads, clubFilter]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === selectedId) || filteredThreads[0] || null,
    [threads, selectedId, filteredThreads]
  );

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const payload = {
        ...newForm,
        target_club_id: newForm.target_club_id > 0 ? newForm.target_club_id : null,
        deadline: newForm.deadline || null,
        form_fields: newForm.kind === 'form' ? newForm.form_fields.filter((f) => f.trim()) : [],
      };
      const res = await api.post('/clubs/communication/messages', payload);
      toast.success(res.data?.message || 'Message envoyé !');
      setShowNewModal(false);
      setNewForm({
        target_club_id: 0,
        subject: '',
        body: '',
        kind: 'info_request',
        priority: 'normal',
        deadline: '',
        form_fields: ['Nom du responsable', 'Nombre de participants prévus'],
      });
      await onRefresh();
      if (res.data?.data?.id) setSelectedId(res.data.data.id);
    } catch {
      toast.error('Impossible d’envoyer la demande.');
    } finally {
      setSending(false);
    }
  };

  const handleAgentReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    setSending(true);
    try {
      await api.post(`/clubs/communication/messages/${activeThread.id}/reply`, { body: replyText.trim() });
      setReplyText('');
      toast.success('Réponse envoyée dans la conversation.');
      await onRefresh();
    } catch {
      toast.error('Échec d’envoi de la réponse.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleStatus = async (status: ClubMessageThread['status']) => {
    if (!activeThread) return;
    try {
      await api.patch(`/clubs/communication/messages/${activeThread.id}/status`, { status });
      toast.success('Statut de la conversation mis à jour.');
      await onRefresh();
    } catch {
      toast.error('Erreur mise à jour statut.');
    }
  };

  const getReplyLink = (thr: ClubMessageThread) =>
    thr.reply_url || `${window.location.origin}/clubs-encg/message/${thr.reply_token}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-500" />
            Messagerie Directe &amp; Formulaires (Agent Communication ⇄ Clubs)
          </h2>
          <p className="text-xs text-slate-500">
            Envoyez une demande d’informations ou un formulaire personnalisé à un club précis (ou à tous les clubs). Le club répond directement sur la plateforme.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold shadow-sm transition"
        >
          <Plus className="w-4 h-4" /> Nouveau Message / Formulaire
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Threads Inbox */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 space-y-3 shadow-sm">
          <select
            value={clubFilter}
            onChange={(e) => setClubFilter(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
          >
            <option value={0}>Tous les clubs ({threads.length})</option>
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          {filteredThreads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
              Aucun échange pour le moment. Cliquez sur « Nouveau Message / Formulaire » pour contacter un club.
            </div>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filteredThreads.map((thr) => {
                const st = THREAD_STATUS[thr.status];
                const isSelected = activeThread?.id === thr.id;
                return (
                  <button
                    key={thr.id}
                    type="button"
                    onClick={() => setSelectedId(thr.id)}
                    className={`w-full text-left p-3 rounded-xl border transition space-y-1 ${
                      isSelected
                        ? 'border-[#0c2340] dark:border-amber-400 bg-sky-50/60 dark:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-[#0c2340] dark:text-amber-300 truncate">{thr.club_name}</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${st.cls}`}>{st.label}</span>
                    </div>
                    <div className="font-bold text-xs text-slate-900 dark:text-white truncate">{thr.subject}</div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500">
                      <span>{thr.kind === 'form' ? '📋 Formulaire' : thr.kind === 'info_request' ? '❓ Demande infos' : '💬 Message'}</span>
                      {thr.priority === 'urgent' && <span className="text-rose-600 font-bold">· URGENT</span>}
                      <span>· {thr.messages.length} msg</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Thread Conversation */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col shadow-sm overflow-hidden min-h-[480px]">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center p-10 text-xs text-slate-400">
              Sélectionnez une conversation à gauche ou envoyez une nouvelle demande.
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-amber-600 uppercase">
                    {activeThread.club_name} {activeThread.deadline ? `· Échéance : ${activeThread.deadline}` : ''}
                  </div>
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{activeThread.subject}</h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(getReplyLink(activeThread));
                      toast.success('Lien direct de réponse du club copié !');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copier Lien Réponse Club
                  </button>
                  <a
                    href={getReplyLink(activeThread)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Vue Club
                  </a>
                  {activeThread.status !== 'closed' ? (
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus('closed')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-[11px] font-bold"
                    >
                      <Lock className="w-3 h-3" /> Clôturer
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus('open')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                    >
                      Réouvrir
                    </button>
                  )}
                </div>
              </div>

              {/* Structured Form Answers (if kind === 'form') */}
              {activeThread.form_fields.length > 0 && (
                <div className="mx-4 mt-3 p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5" /> Formulaire demandé au Club
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {activeThread.form_fields.map((field) => (
                      <div key={field} className="bg-white dark:bg-slate-900 rounded-lg p-2 border border-indigo-100 dark:border-slate-700">
                        <div className="text-[10px] font-bold text-slate-500">{field}</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                          {activeThread.form_answers?.[field] || <span className="italic text-slate-400">En attente de réponse...</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Chat Messages */}
              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[340px]">
                {activeThread.messages.map((m) => {
                  const isAgent = m.sender_type === 'agent';
                  return (
                    <div key={m.id} className={`flex ${isAgent ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                          isAgent
                            ? 'bg-[#0c2340] text-white rounded-br-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-bl-sm'
                        }`}
                      >
                        <div className={`text-[10px] font-bold ${isAgent ? 'text-amber-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {m.sender_name} · {isAgent ? 'Service Communication' : activeThread.club_name}
                        </div>
                        <div className="whitespace-pre-wrap leading-relaxed">{m.body}</div>
                        {m.attachment_url && (
                          <a
                            href={m.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className={`inline-flex items-center gap-1 mt-1 px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                              isAgent ? 'bg-white/15 text-white' : 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300'
                            }`}
                          >
                            <Paperclip className="w-3 h-3" /> {m.attachment_name || 'Pièce jointe'}
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reply Input + 1-Click Quick Replies */}
              {activeThread.status !== 'closed' && (
                <div className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Affiche validée ✓',
                      'Merci de préciser la salle et l’horaire.',
                      'Veuillez joindre la liste des intervenants.',
                      'Bien reçu, dossier en cours de validation.',
                    ].map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => setReplyText(quick)}
                        className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-amber-100 dark:bg-slate-800 dark:hover:bg-amber-950/50 text-[10px] font-bold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                      >
                        ⚡ {quick}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleAgentReply} className="flex gap-2">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Répondre au club directement ici..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={sending || !replyText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" /> Envoyer
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Message / Form Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateThread}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-base">Envoyer un Message ou Formulaire aux Clubs</h3>
              <button type="button" onClick={() => setShowNewModal(false)}><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Destinataire</label>
                <select
                  value={newForm.target_club_id}
                  onChange={(e) => setNewForm({ ...newForm, target_club_id: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
                >
                  <option value={0}>📢 Tous les clubs ENCG Fès (Diffusion globale)</option>
                  {clubs.map((c) => (
                    <option key={c.id} value={c.id}>🎯 {c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Type d’échange</label>
                <select
                  value={newForm.kind}
                  onChange={(e) => setNewForm({ ...newForm, kind: e.target.value as ClubMessageThread['kind'] })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
                >
                  <option value="info_request">❓ Demande d’informations</option>
                  <option value="form">📋 Formulaire à remplir</option>
                  <option value="message">💬 Message direct</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Priorité &amp; Échéance</label>
                <div className="flex gap-1.5">
                  <select
                    value={newForm.priority}
                    onChange={(e) => setNewForm({ ...newForm, priority: e.target.value as 'normal' | 'urgent' })}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs"
                  >
                    <option value="normal">Normale</option>
                    <option value="urgent">Urgente</option>
                  </select>
                  <input
                    type="date"
                    value={newForm.deadline}
                    onChange={(e) => setNewForm({ ...newForm, deadline: e.target.value })}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Objet *</label>
                <input
                  required
                  value={newForm.subject}
                  onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })}
                  placeholder="Ex: Liste du nouveau bureau + besoins Journée d'Intégration"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Message / Instructions *</label>
                <textarea
                  required
                  rows={3}
                  value={newForm.body}
                  onChange={(e) => setNewForm({ ...newForm, body: e.target.value })}
                  placeholder="Expliquez au club les informations ou documents attendus..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>

              {newForm.kind === 'form' && (
                <div className="sm:col-span-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/20 p-3 space-y-2">
                  <div className="text-xs font-bold text-indigo-800 dark:text-indigo-300">
                    Questions du formulaire que le club devra remplir :
                  </div>
                  <div className="space-y-1.5">
                    {newForm.form_fields.map((f, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 bg-white dark:bg-slate-800 px-2.5 py-1.5 rounded-lg text-xs">
                        <span className="font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500" /> {f}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNewForm({ ...newForm, form_fields: newForm.form_fields.filter((_, i) => i !== idx) })}
                          className="text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newFieldInput}
                      onChange={(e) => setNewFieldInput(e.target.value)}
                      placeholder="Ajouter une question (ex: Nombre de tables souhaitées)"
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFieldInput.trim()) return;
                        setNewForm({ ...newForm, form_fields: [...newForm.form_fields, newFieldInput.trim()] });
                        setNewFieldInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                    >
                      + Ajouter
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setShowNewModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">
                Annuler
              </button>
              <button type="submit" disabled={sending} className="px-5 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold disabled:opacity-50">
                {sending ? 'Envoi...' : 'Envoyer au(x) Club(s)'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
