import React, { useState } from 'react';
import {
  ArrowRightLeft, CheckCircle2, Crown, FileText, PlusCircle, Search, ShieldCheck, UserCheck, Users, X, XCircle,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubCreationRequest, ClubPassationRequest, ClubStat } from './ClubTypes';
import { openPdfBlobSafe } from './openPdfBlobSafe';

interface Props {
  clubs: ClubStat[];
  creationRequests: ClubCreationRequest[];
  passationRequests?: ClubPassationRequest[];
  onRefresh: () => Promise<void>;
}

interface StudentOption {
  id: number;
  name: string;
  email: string;
}

export const ClubGovernanceCreationsTab: React.FC<Props> = ({ clubs, creationRequests, passationRequests = [], onRefresh }) => {
  const [approvingReq, setApprovingReq] = useState<ClubCreationRequest | null>(null);
  const [assigningClub, setAssigningClub] = useState<ClubStat | null>(null);
  const [reviewingPassId, setReviewingPassId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [presidentForm, setPresidentForm] = useState({
    president_name: '',
    president_email: '',
    allocated_budget_dh: 15000,
  });

  const [studentQuery, setStudentQuery] = useState('');
  const [studentResults, setStudentResults] = useState<StudentOption[]>([]);

  const searchStudents = async (q: string) => {
    setStudentQuery(q);
    try {
      const res = await api.get(`/clubs/communication/students-search?q=${encodeURIComponent(q)}`);
      setStudentResults((res.data?.data || []) as StudentOption[]);
    } catch {
      setStudentResults([]);
    }
  };

  const handleApproveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingReq) return;
    setSaving(true);
    try {
      await api.post(`/clubs/communication/creation-requests/${approvingReq.id}/review`, {
        decision: 'approved',
        ...presidentForm,
      });
      toast.success(`Club « ${approvingReq.name} » approuvé et Président désigné !`);
      setApprovingReq(null);
      await onRefresh();
    } catch {
      toast.error('Erreur lors de l’approbation du club.');
    } finally {
      setSaving(false);
    }
  };

  const handleRejectRequest = async (reqId: string) => {
    try {
      await api.post(`/clubs/communication/creation-requests/${reqId}/review`, {
        decision: 'rejected',
        admin_note: 'Demande non retenue par le Service Communication.',
      });
      toast.success('Demande de création refusée.');
      await onRefresh();
    } catch {
      toast.error('Impossible de refuser la demande.');
    }
  };

  const handleAssignPresident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningClub) return;
    setSaving(true);
    try {
      await api.patch(`/clubs/communication/clubs/${assigningClub.id}/president`, {
        president_name: presidentForm.president_name,
        president_email: presidentForm.president_email,
      });
      toast.success(`Président affecté à « ${assigningClub.name} » !`);
      setAssigningClub(null);
      await onRefresh();
    } catch {
      toast.error('Impossible d’affecter le Président.');
    } finally {
      setSaving(false);
    }
  };

  const pendingReqs = creationRequests.filter((r) => r.status === 'pending');
  const historyReqs = creationRequests.filter((r) => r.status !== 'pending');
  const pendingPassations = passationRequests.filter((p) => p.status === 'pending');
  const historyPassations = passationRequests.filter((p) => p.status !== 'pending');

  const handleReviewPassation = async (pass: ClubPassationRequest, decision: 'approved' | 'rejected') => {
    setReviewingPassId(pass.id);
    try {
      const res = await api.post(`/clubs/communication/passation-requests/${pass.id}/review`, {
        decision,
        admin_note: decision === 'approved'
          ? `Passation officielle validée (${pass.new_academic_year}) — pouvoirs transférés à ${pass.new_president_name}.`
          : 'Demande de passation refusée par le Service Communication.',
      });
      toast.success(res.data?.message || (decision === 'approved' ? 'Passation validée !' : 'Passation refusée.'));
      await onRefresh();
    } catch {
      toast.error('Impossible de traiter la demande de passation.');
    } finally {
      setReviewingPassId(null);
    }
  };

  const openPassationPdf = async (clubId: number) => {
    await openPdfBlobSafe(`/clubs/communication/clubs/${clubId}/passation-pdf`, `PV_Passation_Club_${clubId}`);
  };

  return (
    <div className="space-y-6">
      {/* SECTION 0: DEMANDES DE PASSATION DE POUVOIR (FIN DE MANDAT / DIPLÔMATION) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-indigo-500" />
              Demandes de Passation de Pouvoir &amp; Renouvellement de Bureau ({pendingPassations.length} en attente)
            </h2>
            <p className="text-xs text-slate-500">
              Lorsqu’un Président sortant est diplômé ou termine son mandat annuel, il propose son successeur et le nouveau Bureau. Votre validation archive son mandat, révoque son accès Président et transfère immédiatement les droits à la nouvelle équipe.
            </p>
          </div>
        </div>

        {pendingPassations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500">
            Aucune demande de passation en attente pour le moment.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingPassations.map((pass) => (
              <div
                key={pass.id}
                className="rounded-2xl border-2 border-indigo-300/80 dark:border-indigo-700/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-200 text-indigo-900 text-[10px] font-extrabold uppercase">
                        Passation en attente
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                        Mandat {pass.new_academic_year}
                      </span>
                      <span className="text-[11px] text-slate-500">{pass.reason}</span>
                    </div>
                    <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{pass.club_name}</h3>
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      Sortant : <strong>{pass.outgoing_president_name}</strong> ({pass.outgoing_president_email}) ➔{' '}
                      Nouveau Président : <strong className="text-emerald-700 dark:text-emerald-300">{pass.new_president_name}</strong> ({pass.new_president_email})
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={reviewingPassId === pass.id}
                      onClick={() => void handleReviewPassation(pass, 'approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {reviewingPassId === pass.id ? 'Transfert...' : 'Approuver & Transférer le Pouvoir'}
                    </button>
                    <button
                      type="button"
                      disabled={reviewingPassId === pass.id}
                      onClick={() => void handleReviewPassation(pass, 'rejected')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold transition disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" /> Refuser
                    </button>
                  </div>
                </div>

                {pass.new_bureau && pass.new_bureau.length > 0 && (
                  <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3">
                    <div className="text-[11px] font-bold uppercase text-slate-500 mb-1.5">
                      Nouveau Bureau Exécutif Proposé ({pass.new_bureau.length} membre(s))
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {pass.new_bureau.map((m, i) => (
                        <div key={i} className="bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg">
                          <span className="font-bold text-[#0c2340] dark:text-amber-300">{m.role_label}</span> : {m.name} ({m.email})
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pass.handover_notes && (
                  <div className="text-xs text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-900/40 rounded-lg px-3 py-2">
                    <strong>Notes de passation :</strong> {pass.handover_notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {historyPassations.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase text-slate-500">Historique des Passations</div>
            {historyPassations.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-800/40 px-3 py-2 rounded-xl">
                <div>
                  <strong>{p.club_name}</strong> ({p.new_academic_year}) : {p.outgoing_president_name} ➔ <strong>{p.new_president_name}</strong>
                </div>
                <div className="flex items-center gap-2">
                  {p.status === 'approved' && (
                    <button
                      type="button"
                      onClick={() => void openPassationPdf(p.club_id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0c2340] text-amber-300 text-[11px] font-bold"
                    >
                      <FileText className="w-3.5 h-3.5" /> PV Passation PDF
                    </button>
                  )}
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    p.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {p.status === 'approved' ? 'Validée' : 'Refusée'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 1: DEMANDES DE CRÉATION DE CLUBS */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-amber-500" />
              Demandes de Création &amp; Renouvellement de Clubs ({pendingReqs.length} en attente)
            </h2>
            <p className="text-xs text-slate-500">
              Tout étudiant peut soumettre une demande de création ou de renouvellement (avec copie CIN et liste des membres). Votre approbation agrée le club et active immédiatement le compte Président.
            </p>
          </div>
        </div>

        {pendingReqs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
            Aucune demande de création ou renouvellement en attente pour le moment.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingReqs.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border-2 border-amber-300/80 dark:border-amber-700/60 bg-amber-50/50 dark:bg-amber-950/20 p-4 flex flex-wrap items-start justify-between gap-4"
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      req.request_type === 'renewal' ? 'bg-indigo-600 text-white' : 'bg-[#0c2340] text-amber-300'
                    }`}>
                      {req.request_type === 'renewal' ? '🔄 Renouvèlement' : '✨ Création'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-extrabold uppercase">
                      En attente d’approbation
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                      {req.genre}
                    </span>
                    {req.domiciled_at_encgf !== undefined && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        req.domiciled_at_encgf ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}>
                        Domicilié ENCGF : {req.domiciled_at_encgf ? 'Oui' : 'Non'}
                      </span>
                    )}
                    {req.creation_date && (
                      <span className="text-[11px] font-semibold text-slate-500">Créé le {req.creation_date}</span>
                    )}
                  </div>
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{req.name}</h3>
                  {req.slogan && <p className="text-xs italic text-slate-600 dark:text-slate-300">« {req.slogan} »</p>}
                  <p className="text-xs text-slate-700 dark:text-slate-300">{req.description}</p>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 pt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>Déposé par <strong>{req.requested_by_name}</strong> ({req.academic_email || req.requested_by_email})</span>
                    {req.cin_number && <span>CIN : <strong className="font-mono">{req.cin_number}</strong></span>}
                    {req.phone && <span>Tél : <strong>{req.phone}</strong></span>}
                  </div>
                  {(req.cin_copy_url || req.members_list_url) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1.5">
                      {req.cin_copy_url && (
                        <a
                          href={req.cin_copy_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-[#0c2340] dark:text-amber-300 hover:border-amber-400"
                        >
                          <FileText className="w-3.5 h-3.5 text-amber-500" /> Voir Copie CIN
                        </a>
                      )}
                      {req.members_list_url && (
                        <a
                          href={req.members_list_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:border-emerald-400"
                        >
                          <Users className="w-3.5 h-3.5 text-emerald-600" /> Liste des Membres (2026/2027)
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setApprovingReq(req);
                      setPresidentForm({
                        president_name: req.requested_by_name,
                        president_email: req.proposed_president_email || req.requested_by_email,
                        allocated_budget_dh: 15000,
                      });
                      void searchStudents('');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approuver &amp; Désigner Président
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRejectRequest(req.id)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold transition"
                  >
                    <XCircle className="w-4 h-4" /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {historyReqs.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-[11px] font-bold uppercase text-slate-400">Historique des demandes traitées ({historyReqs.length})</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {historyReqs.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                  <div>
                    <span className="font-bold">{r.name}</span>
                    <span className="text-slate-500"> · {r.requested_by_name}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    r.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {r.status === 'approved' ? 'Approuvé ✓' : 'Refusé'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: GOUVERNANCE — PRÉSIDENTS, VICE-PRÉSIDENTS & BUREAUX */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" />
            Affectation des Présidents &amp; Bureaux Exécutifs ({clubs.length} clubs)
          </h2>
          <p className="text-xs text-slate-500">
            Vous affectez le Président de chaque club. Le Président nomme ensuite son Vice-Président (suppléant en cas d’absence), Secrétaire Général et Community Manager.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clubs.map((club) => (
            <div key={club.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/40 dark:bg-slate-800/30">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">{club.name}</h3>
                  <span className="text-[11px] text-slate-500">{club.category}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void openPdfBlobSafe(`/clubs/communication/clubs/${club.id}/accreditation-pdf`, `Agrement_${club.name}`)}
                    title="Télécharger l'Attestation Officielle d'Agrément du Club (PDF)"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-extrabold"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Agrément PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssigningClub(club);
                      setPresidentForm({
                        president_name: club.president_name || '',
                        president_email: club.president_email || '',
                        allocated_budget_dh: club.allocated_budget_dh,
                      });
                      void searchStudents('');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-[11px] font-bold shrink-0"
                  >
                    Affecter Président
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60">
                  <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <Crown className="w-3 h-3" /> Président Officiel
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{club.president_name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{club.president_email || 'Aucun email affecté'}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/50">
                  <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <UserCheck className="w-3 h-3" /> Vice-Président (Suppléant)
                  </div>
                  {club.vice_president_name ? (
                    <>
                      <div className="font-bold text-slate-900 dark:text-white mt-0.5">{club.vice_president_name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{club.vice_president_email}</div>
                    </>
                  ) : (
                    <div className="text-[11px] italic text-slate-400 mt-0.5">À nommer par le Président</div>
                  )}
                </div>

                {(club.bureau?.length ?? 0) > 0 && (
                  <div className="pt-1 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{club.bureau?.length} membre(s) nommés au Bureau (SG, CM, Trésorier...)</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL: APPROVE CREATION OR ASSIGN PRESIDENT (with live Student Search) */}
      {(approvingReq || assigningClub) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={approvingReq ? handleApproveRequest : handleAssignPresident}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm">
                {approvingReq ? `Approuver « ${approvingReq.name} » & Désigner Président` : `Affecter le Président — ${assigningClub?.name}`}
              </h3>
              <button type="button" onClick={() => { setApprovingReq(null); setAssigningClub(null); }}><X className="w-4 h-4" /></button>
            </div>

            {/* Live Student Picker */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 space-y-2">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <Search className="w-3.5 h-3.5" /> Rechercher un étudiant ENCG Fès (optionnel)
              </label>
              <input
                value={studentQuery}
                onChange={(e) => void searchStudents(e.target.value)}
                placeholder="Tapez un nom ou email étudiant..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
              {studentResults.length > 0 && (
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {studentResults.slice(0, 6).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setPresidentForm((f) => ({ ...f, president_name: st.name, president_email: st.email }))}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-100/70 dark:hover:bg-slate-700 text-xs flex items-center justify-between"
                    >
                      <span className="font-bold">{st.name}</span>
                      <span className="text-[11px] text-slate-500">{st.email}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Nom &amp; Prénom du Président *</label>
              <input
                required
                value={presidentForm.president_name}
                onChange={(e) => setPresidentForm({ ...presidentForm, president_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Email du compte étudiant Président *</label>
              <input
                required
                type="email"
                value={presidentForm.president_email}
                onChange={(e) => setPresidentForm({ ...presidentForm, president_email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            {approvingReq && (
              <div>
                <label className="block text-xs font-bold mb-1">Dotation initiale ENCG (DH)</label>
                <input
                  type="number"
                  min={0}
                  value={presidentForm.allocated_budget_dh}
                  onChange={(e) => setPresidentForm({ ...presidentForm, allocated_budget_dh: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Notification auto envoyée au Président
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setApprovingReq(null); setAssigningClub(null); }} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">
                  Annuler
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-50">
                  {saving ? 'Enregistrement...' : approvingReq ? 'Approuver & Créer' : 'Enregistrer'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
