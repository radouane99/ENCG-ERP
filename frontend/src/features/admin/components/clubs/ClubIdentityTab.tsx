import React, { useState } from 'react';
import {
  Building2, CheckCircle2, Edit3, Globe, Mail, Phone, Plus, Sparkles, Upload, UserCheck, Users, X, XCircle,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { CLUB_GENRES, ClubCreationRequest, ClubStat } from './ClubTypes';

interface Props {
  clubs: ClubStat[];
  creationRequests?: ClubCreationRequest[];
  onRefresh: () => Promise<void>;
}

export const ClubIdentityTab: React.FC<Props> = ({ clubs, creationRequests = [], onRefresh }) => {
  const [editingClub, setEditingClub] = useState<ClubStat | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [approvingReq, setApprovingReq] = useState<ClubCreationRequest | null>(null);
  const [approveForm, setApproveForm] = useState({ president_email: '', president_name: '', allocated_budget_dh: 15000 });
  const [saving, setSaving] = useState(false);
  const [uploadingLogoId, setUploadingLogoId] = useState<number | null>(null);

  const [form, setForm] = useState({
    name: '',
    genre: CLUB_GENRES[0],
    slogan: '',
    description: '',
    president_name: '',
    president_email: '',
    president_phone: '',
    instagram_url: '',
    linkedin_url: '',
    founded_year: String(new Date().getFullYear()),
    accent_color: '#0c2340',
    allocated_budget_dh: 15000,
  });

  const openEdit = (club: ClubStat) => {
    setForm({
      name: club.name,
      genre: club.category || CLUB_GENRES[0],
      slogan: club.slogan || '',
      description: club.description || '',
      president_name: club.president_name || '',
      president_email: club.president_email || '',
      president_phone: club.president_phone || '',
      instagram_url: club.instagram_url || '',
      linkedin_url: club.linkedin_url || '',
      founded_year: club.founded_year || '',
      accent_color: club.accent_color || '#0c2340',
      allocated_budget_dh: club.allocated_budget_dh,
    });
    setEditingClub(club);
  };

  const openCreate = () => {
    setForm({
      name: '',
      genre: CLUB_GENRES[0],
      slogan: '',
      description: '',
      president_name: '',
      president_email: '',
      president_phone: '',
      instagram_url: '',
      linkedin_url: '',
      founded_year: String(new Date().getFullYear()),
      accent_color: '#0c2340',
      allocated_budget_dh: 15000,
    });
    setShowCreateModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingClub) {
        await api.patch(`/clubs/communication/clubs/${editingClub.id}/profile`, form);
        toast.success('Identité du club mise à jour.');
        setEditingClub(null);
      } else {
        await api.post('/clubs/communication/clubs', form);
        toast.success('Nouveau club créé avec succès.');
        setShowCreateModal(false);
      }
      await onRefresh();
    } catch {
      toast.error('Impossible d’enregistrer les informations du club.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadLogo = async (clubId: number, file: File) => {
    setUploadingLogoId(clubId);
    try {
      const fd = new FormData();
      fd.append('logo', file);
      await api.post(`/clubs/communication/clubs/${clubId}/logo`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Logo officiel du club mis à jour.');
      await onRefresh();
    } catch {
      toast.error('Échec de l’envoi du logo (JPG/PNG/WEBP max 3 Mo).');
    } finally {
      setUploadingLogoId(null);
    }
  };

  const pendingCreations = creationRequests.filter((r) => r.status === 'pending');

  const handleApproveCreation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingReq) return;
    setSaving(true);
    try {
      await api.post(`/clubs/communication/creation-requests/${approvingReq.id}/review`, {
        decision: 'approved',
        ...approveForm,
      });
      toast.success('Club approuvé et Président désigné !');
      setApprovingReq(null);
      await onRefresh();
    } catch {
      toast.error('Impossible d’approuver la création du club.');
    } finally {
      setSaving(false);
    }
  };

  const handleRejectCreation = async (reqId: string) => {
    try {
      await api.post(`/clubs/communication/creation-requests/${reqId}/review`, {
        decision: 'rejected',
        admin_note: 'Demande non retenue par le Service Communication.',
      });
      toast.success('Demande refusée.');
      await onRefresh();
    } catch {
      toast.error('Erreur refus demande.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Pending Club Creation Requests from Students */}
      {pendingCreations.length > 0 && (
        <div className="rounded-2xl border-2 border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/20 p-5 space-y-3">
          <div className="font-extrabold text-sm text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-amber-600" />
            {pendingCreations.length} Demande(s) de Création de Club soumise(s) par des Étudiants
          </div>
          <div className="space-y-2.5">
            {pendingCreations.map((req) => (
              <div key={req.id} className="bg-white dark:bg-slate-900 rounded-xl border border-amber-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                    {req.name}
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">{req.genre}</span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">{req.description}</div>
                  <div className="text-[11px] text-slate-500">
                    Demandé par <strong>{req.requested_by_name}</strong> ({req.requested_by_email}) · Président proposé : <strong>{req.proposed_president_email}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setApprovingReq(req);
                      setApproveForm({
                        president_email: req.proposed_president_email || req.requested_by_email,
                        president_name: req.requested_by_name,
                        allocated_budget_dh: 15000,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approuver &amp; Désigner Président
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRejectCreation(req.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Espace Identité &amp; Vitrine des Clubs ENCG Fès
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Logo officiel, slogan, genre du club, description, bureau exécutif et réseaux sociaux (utilisés automatiquement sur les Autorisations PDF et Attestations).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold shadow-sm transition"
        >
          <Plus className="w-4 h-4" /> Nouveau Club
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {clubs.map((club) => (
          <div
            key={club.id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col"
          >
            <div
              className="h-3 w-full"
              style={{ backgroundColor: club.accent_color || '#0c2340' }}
            />
            <div className="p-5 flex-1 flex flex-col gap-3">
              <div className="flex items-start gap-3.5">
                <div className="relative group shrink-0">
                  <div className="w-16 h-16 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
                    {club.logo_url ? (
                      <img src={club.logo_url} alt={club.name} className="w-full h-full object-contain p-1" />
                    ) : (
                      <Building2 className="w-7 h-7 text-slate-400" />
                    )}
                  </div>
                  <label
                    title="Changer le logo du club"
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#0c2340] text-white flex items-center justify-center cursor-pointer shadow hover:bg-amber-600 transition"
                  >
                    <Upload className="w-3 h-3" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={uploadingLogoId === club.id}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadLogo(club.id, f);
                      }}
                    />
                  </label>
                </div>

                <div className="min-w-0 flex-1">
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 mb-1">
                    {club.category}
                  </span>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm leading-tight truncate">
                    {club.name}
                  </h3>
                  {club.slogan ? (
                    <p className="text-xs italic text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      « {club.slogan} »
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 mt-0.5 italic">Aucun slogan défini</p>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 flex-1">
                {club.description || 'Ajoutez la présentation officielle du club, ses objectifs et ses axes d’activité.'}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Prés. : {club.president_name}</span>
                  <span>· {club.members_count} membres</span>
                </div>
                {club.vice_president_name && (
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>VP (Suppléant) : {club.vice_president_name}</span>
                  </div>
                )}
                {club.president_email && (
                  <div className="flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span className="truncate">{club.president_email}</span>
                  </div>
                )}
                {club.president_phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{club.president_phone}</span>
                  </div>
                )}
                {(club.instagram_url || club.linkedin_url) && (
                  <div className="flex items-center gap-2 pt-1">
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                    {club.instagram_url && (
                      <a href={club.instagram_url} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline font-semibold">
                        Instagram
                      </a>
                    )}
                    {club.linkedin_url && (
                      <a href={club.linkedin_url} target="_blank" rel="noreferrer" className="text-sky-600 hover:underline font-semibold">
                        LinkedIn
                      </a>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => openEdit(club)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              >
                <Edit3 className="w-3.5 h-3.5" /> Modifier Identité &amp; Bureau
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Approve Club Creation & Assign President Modal */}
      {approvingReq && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleApproveCreation} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm">Approuver « {approvingReq.name} » &amp; Affecter Président</h3>
              <button type="button" onClick={() => setApprovingReq(null)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Email du Président désigné (compte étudiant) *</label>
              <input
                required
                type="email"
                value={approveForm.president_email}
                onChange={(e) => setApproveForm({ ...approveForm, president_email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nom &amp; Prénom du Président *</label>
              <input
                required
                value={approveForm.president_name}
                onChange={(e) => setApproveForm({ ...approveForm, president_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Dotation initiale ENCG (DH)</label>
              <input
                type="number"
                min={0}
                value={approveForm.allocated_budget_dh}
                onChange={(e) => setApproveForm({ ...approveForm, allocated_budget_dh: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setApprovingReq(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">Annuler</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Confirmer &amp; Créer le Club</button>
            </div>
          </form>
        </div>
      )}

      {(editingClub || showCreateModal) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                {editingClub ? `Identité — ${editingClub.name}` : 'Créer un nouveau Club ENCG Fès'}
              </h3>
              <button
                type="button"
                onClick={() => { setEditingClub(null); setShowCreateModal(false); }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Nom officiel du Club *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex: Club Finance & Entrepreneuriat ENCG Fès"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Genre / Catégorie *</label>
                <select
                  value={form.genre}
                  onChange={(e) => setForm({ ...form, genre: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {CLUB_GENRES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Couleur identitaire</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.accent_color}
                    onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                    className="h-9 w-12 rounded-lg border border-slate-200 cursor-pointer"
                  />
                  <input
                    value={form.founded_year}
                    onChange={(e) => setForm({ ...form, founded_year: e.target.value })}
                    placeholder="Année création (ex: 2018)"
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Slogan officiel du Club</label>
                <input
                  value={form.slogan}
                  onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                  placeholder="Ex: Innover, Entreprendre, Impacter"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Description &amp; Mission</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Présentation des objectifs, axes d'action et activités phares du club..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Président(e) du Bureau</label>
                <input
                  value={form.president_name}
                  onChange={(e) => setForm({ ...form, president_name: e.target.value })}
                  placeholder="Nom & Prénom"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Téléphone Bureau</label>
                <input
                  value={form.president_phone}
                  onChange={(e) => setForm({ ...form, president_phone: e.target.value })}
                  placeholder="06..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Email du Club</label>
                <input
                  type="email"
                  value={form.president_email}
                  onChange={(e) => setForm({ ...form, president_email: e.target.value })}
                  placeholder="club@encg-fes.ac.ma"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              {!editingClub && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Dotation initiale (DH)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.allocated_budget_dh}
                    onChange={(e) => setForm({ ...form, allocated_budget_dh: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Lien Instagram</label>
                <input
                  value={form.instagram_url}
                  onChange={(e) => setForm({ ...form, instagram_url: e.target.value })}
                  placeholder="https://instagram.com/..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Lien LinkedIn</label>
                <input
                  value={form.linkedin_url}
                  onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
                  placeholder="https://linkedin.com/company/..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => { setEditingClub(null); setShowCreateModal(false); }}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold disabled:opacity-50"
              >
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
