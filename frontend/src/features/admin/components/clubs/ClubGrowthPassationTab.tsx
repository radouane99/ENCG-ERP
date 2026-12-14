import React, { useState } from 'react';
import {
  Briefcase, CheckCircle2, ExternalLink, FileText, Handshake,
  Plus, Trash2, UserPlus, XCircle,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubApplication, ClubSponsor, ClubStat } from './ClubTypes';

interface Props {
  clubs: ClubStat[];
  applications: ClubApplication[];
  sponsors: ClubSponsor[];
  onRefresh: () => Promise<void>;
}

export const ClubGrowthPassationTab: React.FC<Props> = ({ clubs, applications, sponsors, onRefresh }) => {
  const [selectedClubId, setSelectedClubId] = useState<number>(clubs[0]?.id || 0);
  const [newPresident, setNewPresident] = useState('');
  const [saving, setSaving] = useState(false);

  const [sponsorForm, setSponsorForm] = useState({
    company: '',
    contact_name: '',
    role: '',
    phone: '',
    email: '',
    status: 'prospect' as ClubSponsor['status'],
    amount_dh: '',
    notes: '',
  });

  const activeClub = clubs.find((c) => c.id === selectedClubId) || clubs[0];
  const clubSponsors = sponsors.filter((s) => s.club_id === activeClub?.id);

  const openPdf = async (endpoint: string, label: string) => {
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error(`Impossible de générer le PDF (${label}).`);
    }
  };

  const handleReviewApp = async (appId: string, status: 'accepted' | 'rejected') => {
    try {
      await api.patch(`/clubs/communication/applications/${appId}`, { status });
      toast.success(status === 'accepted' ? 'Candidature acceptée !' : 'Candidature refusée.');
      await onRefresh();
    } catch {
      toast.error('Erreur mise à jour candidature.');
    }
  };

  const handleAddSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClub || !sponsorForm.company.trim() || !sponsorForm.contact_name.trim()) return;
    setSaving(true);
    try {
      await api.post(`/clubs/communication/clubs/${activeClub.id}/sponsors`, {
        ...sponsorForm,
        amount_dh: Number(sponsorForm.amount_dh || 0),
      });
      setSponsorForm({ company: '', contact_name: '', role: '', phone: '', email: '', status: 'prospect', amount_dh: '', notes: '' });
      toast.success('Partenaire ajouté au coffre-fort du club.');
      await onRefresh();
    } catch {
      toast.error('Erreur ajout sponsor.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSponsor = async (clubId: number, sponsorId: string) => {
    try {
      await api.delete(`/clubs/communication/clubs/${clubId}/sponsors/${sponsorId}`);
      toast.success('Contact sponsor supprimé.');
      await onRefresh();
    } catch {
      toast.error('Suppression impossible.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Public Showcase Link + Executive Kits */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-amber-500" />
              Kit Partenariat (Dossier Sponsoring PDF) &amp; Passation de Bureau
            </h2>
            <p className="text-xs text-slate-500">
              Sélectionnez un club pour générer son Dossier de Sponsoring Officiel, gérer son Carnet Sponsors ou éditer le PV de Passation.
            </p>
          </div>
          <a
            href="/clubs-encg"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Ouvrir Vitrine Publique /clubs-encg
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Club sélectionné</label>
            <select
              value={activeClub?.id || 0}
              onChange={(e) => setSelectedClubId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
            >
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Nouveau Président (pour PV Passation)</label>
            <input
              value={newPresident}
              onChange={(e) => setNewPresident(e.target.value)}
              placeholder="Nom du Président entrant..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {activeClub && (
              <>
                <button
                  type="button"
                  onClick={() => void openPdf(`/clubs/communication/clubs/${activeClub.id}/sponsoring-dossier-pdf`, 'Dossier Sponsoring')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c2340] text-xs font-extrabold transition"
                >
                  <FileText className="w-3.5 h-3.5" /> Dossier Sponsoring PDF
                </button>
                <button
                  type="button"
                  onClick={() => void openPdf(
                    `/clubs/communication/clubs/${activeClub.id}/passation-pdf?old_president=${encodeURIComponent(activeClub.president_name)}&new_president=${encodeURIComponent(newPresident || 'Président Entrant')}`,
                    'PV Passation'
                  )}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold transition"
                >
                  <Handshake className="w-3.5 h-3.5" /> PV Passation PDF
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Carnet Sponsors CRM (Mémoire du Club) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <Handshake className="w-4 h-4 text-indigo-500" />
          Coffre-Fort Carnet Sponsors — {activeClub?.name} ({clubSponsors.length})
        </div>

        {clubSponsors.length > 0 && (
          <div className="space-y-2">
            {clubSponsors.map((sp) => (
              <div key={sp.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-extrabold text-slate-900 dark:text-white">{sp.company}</span>
                  <span className="text-slate-500"> · {sp.contact_name}{sp.role ? ` (${sp.role})` : ''}</span>
                  <div className="text-[11px] text-slate-500">
                    {sp.phone && <span>📞 {sp.phone} · </span>}
                    {sp.email && <span>✉ {sp.email}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-200 font-bold text-[10px] uppercase">
                    {sp.status}
                  </span>
                  {sp.amount_dh > 0 && (
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">{sp.amount_dh.toLocaleString('fr-FR')} DH</span>
                  )}
                  <button type="button" onClick={() => void handleDeleteSponsor(sp.club_id, sp.id)} className="text-rose-500 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddSponsor} className="grid grid-cols-1 sm:grid-cols-6 gap-2">
          <input required value={sponsorForm.company} onChange={(e) => setSponsorForm({ ...sponsorForm, company: e.target.value })} placeholder="Entreprise *" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs" />
          <input required value={sponsorForm.contact_name} onChange={(e) => setSponsorForm({ ...sponsorForm, contact_name: e.target.value })} placeholder="Contact *" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs" />
          <input value={sponsorForm.phone} onChange={(e) => setSponsorForm({ ...sponsorForm, phone: e.target.value })} placeholder="Téléphone" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs" />
          <input value={sponsorForm.email} onChange={(e) => setSponsorForm({ ...sponsorForm, email: e.target.value })} placeholder="Email" className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs" />
          <select value={sponsorForm.status} onChange={(e) => setSponsorForm({ ...sponsorForm, status: e.target.value as ClubSponsor['status'] })} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs">
            <option value="prospect">Prospect</option>
            <option value="contacted">Contacté</option>
            <option value="confirmed">Confirmé</option>
            <option value="partner">Partenaire Officiel</option>
          </select>
          <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0c2340] text-white text-xs font-bold px-3 py-1.5">
            <Plus className="w-3.5 h-3.5" /> Ajouter
          </button>
        </form>
      </div>

      {/* Candidatures Recrutement (from /clubs-encg) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-emerald-600" />
          Candidatures Recrutement Étudiants ({applications.length})
        </div>

        {applications.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
            Aucune candidature pour le moment. Partagez le lien <strong>/clubs-encg</strong> lors de la Journée d’Intégration.
          </div>
        ) : (
          <div className="space-y-2">
            {applications.map((app) => (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {app.full_name} <span className="font-mono text-[10px] text-slate-400">({app.cne})</span>
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                      {app.club_name}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {app.filiere} · Pôle : <strong>{app.pole}</strong> · {app.phone} · {app.email}
                  </div>
                  {app.motivation && <p className="text-[11px] italic text-slate-600 dark:text-slate-300 mt-1">« {app.motivation} »</p>}
                </div>
                <div className="flex items-center gap-1.5">
                  {app.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleReviewApp(app.id, 'accepted')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Accepter
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReviewApp(app.id, 'rejected')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Refuser
                      </button>
                    </>
                  ) : (
                    <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] uppercase ${
                      app.status === 'accepted' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {app.status === 'accepted' ? 'Acceptée ✓' : 'Refusée'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
