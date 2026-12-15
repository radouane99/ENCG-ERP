import React, { useMemo, useState } from 'react';
import {
  AlertTriangle, Award, CheckCircle2, CreditCard, FileText, MonitorPlay,
  Package, Plus, RotateCcw, Trash2, Trophy, X,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubEquipmentItem, ClubStat } from './ClubTypes';

interface Props {
  clubs: ClubStat[];
  equipment: ClubEquipmentItem[];
  totalVotes: number;
  onRefresh: () => Promise<void>;
}

export const ClubEquipmentAndBadgesTab: React.FC<Props> = ({ clubs, equipment, totalVotes, onRefresh }) => {
  const [saving, setSaving] = useState(false);

  // Badge generator state
  const [badgeForm, setBadgeForm] = useState({
    clubId: clubs[0]?.id || 0,
    name: clubs[0]?.president_name || '',
    role: 'Président du Club',
    cne: '',
  });

  // Equipment form state
  const [eqForm, setEqForm] = useState({ name: '', category: 'Sonorisation', quantity: 1, condition: 'Bon état' });
  const [loaningItem, setLoaningItem] = useState<ClubEquipmentItem | null>(null);
  const [loanForm, setLoanForm] = useState({
    club_id: clubs[0]?.id || 0,
    borrower_name: '',
    due_date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
  });

  const awardsRanked = useMemo(
    () => [...clubs].sort((a, b) => (b.award_score || 0) - (a.award_score || 0)),
    [clubs]
  );

  const handleGenerateBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!badgeForm.clubId || !badgeForm.name.trim()) return;
    try {
      const res = await api.get(
        `/clubs/communication/clubs/${badgeForm.clubId}/member-badge-pdf?name=${encodeURIComponent(badgeForm.name)}&role=${encodeURIComponent(badgeForm.role)}&cne=${encodeURIComponent(badgeForm.cne)}`,
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Impossible de générer le badge PVC.');
    }
  };

  const handleAddEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eqForm.name.trim()) return;
    setSaving(true);
    try {
      await api.post('/clubs/communication/equipment', eqForm);
      setEqForm({ name: '', category: 'Sonorisation', quantity: 1, condition: 'Bon état' });
      toast.success('Matériel ajouté au stock campus.');
      await onRefresh();
    } catch {
      toast.error('Erreur ajout matériel.');
    } finally {
      setSaving(false);
    }
  };

  const handleLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loaningItem) return;
    setSaving(true);
    try {
      await api.post(`/clubs/communication/equipment/${loaningItem.id}/loan`, loanForm);
      setLoaningItem(null);
      setLoanForm((f) => ({ ...f, borrower_name: '' }));
      toast.success('Prêt matériel enregistré.');
      await onRefresh();
    } catch {
      toast.error('Erreur enregistrement du prêt.');
    } finally {
      setSaving(false);
    }
  };

  const handleReturn = async (id: string) => {
    try {
      await api.post(`/clubs/communication/equipment/${id}/return`);
      toast.success('Retour matériel confirmé.');
      await onRefresh();
    } catch {
      toast.error('Erreur retour matériel.');
    }
  };

  const handleDeleteEq = async (id: string) => {
    try {
      await api.delete(`/clubs/communication/equipment/${id}`);
      toast.success('Matériel retiré du stock.');
      await onRefresh();
    } catch {
      toast.error('Suppression impossible.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Badges PVC CR80 + Écran TV Hall ENCG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleGenerateBadge}
          className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-500" />
              Générateur de Badges Officiels « Bureau &amp; Membres Club » (PVC CR80 PDF)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              value={badgeForm.clubId}
              onChange={(e) => setBadgeForm({ ...badgeForm, clubId: Number(e.target.value) })}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
            >
              {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input
              required
              value={badgeForm.name}
              onChange={(e) => setBadgeForm({ ...badgeForm, name: e.target.value })}
              placeholder="Nom & Prénom *"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <select
              value={badgeForm.role}
              onChange={(e) => setBadgeForm({ ...badgeForm, role: e.target.value })}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            >
              <option>Président du Club</option>
              <option>Vice-Président</option>
              <option>Secrétaire Général</option>
              <option>Trésorier</option>
              <option>Resp. Sponsoring &amp; Partenariats</option>
              <option>Resp. Communication &amp; Médias</option>
              <option>Resp. Logistique &amp; Organisation</option>
              <option>Membre Actif</option>
            </select>
            <input
              value={badgeForm.cne}
              onChange={(e) => setBadgeForm({ ...badgeForm, cne: e.target.value })}
              placeholder="CNE (optionnel)"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs uppercase"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c2340] text-xs font-extrabold transition"
            >
              <Award className="w-4 h-4" /> Générer Badge PVC CR80 (PDF)
            </button>
          </div>
        </form>

        <div className="lg:col-span-4 bg-gradient-to-br from-[#0c2340] to-[#173a66] text-white rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <MonitorPlay className="w-4 h-4" /> Mode Kiosque Hall ENCG
            </div>
            <h3 className="font-extrabold text-base mt-1">Écran TV Affichage Dynamique</h3>
            <p className="text-xs text-slate-300 mt-1">
              Ouvrez cette vue plein écran sur les téléviseurs du Hall ENCG Fès : affiches validées, Top 3 Clubs et QR géant en rotation auto.
            </p>
          </div>
          <a
            href="/affichage-campus"
            target="_blank"
            rel="noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold transition"
          >
            <MonitorPlay className="w-4 h-4" /> Lancer l’Écran TV (/affichage-campus)
          </a>
        </div>
      </div>

      {/* Row 2: Stock & Prêt Matériel Campus */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-sky-500" />
            Stock &amp; Prêt de Matériel Campus ({equipment.length})
          </h3>
        </div>

        <form onSubmit={handleAddEquipment} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input
            required
            value={eqForm.name}
            onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })}
            placeholder="Équipement (ex: Micro HF Shure #1) *"
            className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
          />
          <select
            value={eqForm.category}
            onChange={(e) => setEqForm({ ...eqForm, category: e.target.value })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
          >
            <option>Sonorisation</option>
            <option>Vidéoprojecteur / Écran</option>
            <option>Roll-up / Signalétique</option>
            <option>Mobilier / Tables</option>
            <option>Câbles / Multiprises</option>
          </select>
          <input
            type="number"
            min={1}
            value={eqForm.quantity}
            onChange={(e) => setEqForm({ ...eqForm, quantity: Number(e.target.value) })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0c2340] text-white text-xs font-bold px-3 py-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Ajouter Stock
          </button>
        </form>

        {equipment.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
            Aucun matériel enregistré. Ajoutez vos micros, vidéoprojecteurs, câbles ou roll-ups pour suivre les prêts aux clubs.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {equipment.map((eq) => (
              <div
                key={eq.id}
                className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                  eq.is_overdue
                    ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white">{eq.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-semibold">×{eq.quantity}</span>
                    {eq.status === 'available' ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">Disponible ✓</span>
                    ) : eq.is_overdue ? (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" /> RETARD RETOUR
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">Prêté</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {eq.category}
                    {eq.status === 'loaned' && (
                      <span> · Prêté à <strong>{eq.loaned_club_name}</strong> ({eq.borrower_name}) · Retour prévu : <strong>{eq.due_date}</strong></span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {eq.status === 'available' ? (
                    <button
                      type="button"
                      onClick={() => setLoaningItem(eq)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0c2340] text-white font-bold text-[11px]"
                    >
                      Prêter
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await api.get(`/clubs/communication/equipment/${eq.id}/discharge-pdf`, { responseType: 'blob' });
                            window.open(URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' })), '_blank', 'noopener,noreferrer');
                          } catch {
                            toast.error('Impossible de générer le Bon de Décharge.');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px]"
                      >
                        <FileText className="w-3 h-3" /> Décharge PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReturn(eq.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px]"
                      >
                        <RotateCcw className="w-3 h-3" /> Retourné
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => void handleDeleteEq(eq.id)} className="p-1 text-rose-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Row 3: ENCG Fès Club Awards (60% Score + 40% Votes) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            ENCG Fès Club Awards — Classement Combiné (60% Activité + 40% Vote Étudiant · {totalVotes} votes)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {awardsRanked.slice(0, 6).map((c, idx) => (
            <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                  idx === 0 ? 'bg-amber-400 text-[#0c2340]' : idx === 1 ? 'bg-slate-200 text-slate-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                }`}>
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="font-bold text-xs truncate">{c.name}</div>
                  <div className="text-[11px] text-slate-500">{c.award_votes || 0} votes CNE · {c.activity_score} pts</div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-extrabold text-amber-600">{c.award_score || 0}%</div>
                <div className="text-[9px] uppercase text-slate-400 font-bold">Score Award</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Loan Modal */}
      {loaningItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleLoan} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm">Prêter : {loaningItem.name}</h3>
              <button type="button" onClick={() => setLoaningItem(null)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Club emprunteur</label>
              <select
                value={loanForm.club_id}
                onChange={(e) => setLoanForm({ ...loanForm, club_id: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nom de l’étudiant responsable *</label>
              <input
                required
                value={loanForm.borrower_name}
                onChange={(e) => setLoanForm({ ...loanForm, borrower_name: e.target.value })}
                placeholder="Nom & Prénom + Tél"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Date de retour prévue *</label>
              <input
                required
                type="date"
                value={loanForm.due_date}
                onChange={(e) => setLoanForm({ ...loanForm, due_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLoaningItem(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">Annuler</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirmer Prêt
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
