import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Calendar, XCircle, AlertCircle } from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubAnnualProgram } from './ClubTypes';

interface Props {
  programs: ClubAnnualProgram[];
  onRefresh: () => Promise<void>;
}

export const ClubAnnualProgramsTab: React.FC<Props> = ({ programs, onRefresh }) => {
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const handleReview = async (programId: string, decision: 'approved' | 'changes_requested' | 'rejected') => {
    setReviewingId(programId);
    try {
      const res = await api.post(`/clubs/communication/annual-programs/${programId}/review`, {
        decision,
        admin_note: notes[programId] || '',
      });
      toast.success(res.data?.message || 'Programme annuel arbitré.');
      await onRefresh();
    } catch {
      toast.error('Erreur lors de l’arbitrage du programme annuel.');
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-[#0c2340] to-[#163a69] text-white p-5 border-l-4 border-amber-400">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
          <ClipboardList className="w-4 h-4" /> Réception Directe des Programmes Annuels (Ex-Google Form)
        </div>
        <h2 className="text-lg font-extrabold mt-1">Programmes d’Activités Soumis par les Présidents de Clubs</h2>
        <p className="text-xs text-slate-200 mt-1">
          Toutes les fiches soumises par les clubs arrivent ici directement. En cliquant sur <strong>Approuver &amp; Importer</strong>, chaque activité du programme est créée automatiquement dans le Hub et le Calendrier Campus.
        </p>
      </div>

      {programs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
          <ClipboardList className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">Aucun programme annuel soumis pour le moment</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Dès qu’un Président de Club remplit l’onglet <strong>Programme Annuel</strong> dans son espace <code>/student/mon-club</code>, sa soumission complète apparaîtra ici.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {programs.map((prog) => {
            const isPending = prog.status === 'pending' || prog.status === 'changes_requested';
            return (
              <div key={prog.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0c2340] text-amber-300 text-[10px] font-extrabold uppercase">
                        {prog.academic_year}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{prog.club_name}</h3>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Président : <strong>{prog.president_name}</strong> ({prog.president_email} · {prog.president_phone})
                      {prog.club_vocation ? ` · Vocation : ${prog.club_vocation}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Membres : {prog.members_summary}
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold uppercase ${
                      prog.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : prog.status === 'changes_requested'
                          ? 'bg-amber-100 text-amber-800'
                          : prog.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    {prog.status === 'approved'
                      ? `Approuvé (${prog.imported_activity_ids?.length ?? prog.planned_activities.length} importées)`
                      : prog.status === 'changes_requested'
                        ? 'Complément demandé'
                        : prog.status === 'rejected'
                          ? 'Refusé'
                          : 'En attente'}
                  </span>
                </div>

                {/* Planned Activities List */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {prog.planned_activities.map((pa, i) => (
                    <div key={i} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#0c2340] dark:text-amber-300">#{i + 1} · {pa.title}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                          {pa.type}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300"><strong>Thème :</strong> {pa.theme}</div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3">
                        <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {pa.event_date} ({pa.duration_label})</span>
                        <span>Cible : {pa.target_audience}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300"><strong>Objectifs :</strong> {pa.objectives}</div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300"><strong>Impact attendu :</strong> {pa.expected_impact}</div>
                      {pa.supervisor_name && <div className="text-[11px] text-slate-500"><strong>Encadrant :</strong> {pa.supervisor_name}</div>}
                      {pa.speakers_text && <div className="text-[11px] text-slate-500"><strong>Intervenants :</strong> {pa.speakers_text}</div>}
                      {pa.has_sponsors && <div className="text-[11px] text-emerald-700 dark:text-emerald-400"><strong>Sponsors :</strong> {pa.sponsors || 'Oui'}</div>}
                    </div>
                  ))}
                </div>

                {/* Review Actions */}
                {isPending && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      value={notes[prog.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [prog.id]: e.target.value }))}
                      placeholder="Note / commentaire pour le Président du club (optionnel)..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={reviewingId === prog.id}
                        onClick={() => void handleReview(prog.id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approuver &amp; Importer ({prog.planned_activities.length})
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId === prog.id}
                        onClick={() => void handleReview(prog.id, 'changes_requested')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold disabled:opacity-50"
                      >
                        <AlertCircle className="w-3.5 h-3.5" /> Complément
                      </button>
                      <button
                        type="button"
                        disabled={reviewingId === prog.id}
                        onClick={() => void handleReview(prog.id, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Refuser
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
