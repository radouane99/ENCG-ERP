import React, { useState } from 'react';
import {
  Award, Building2, CheckCircle2, Download, Edit3, Globe, Mail, Phone, Plus, Sparkles, Upload, UserCheck, Users, X, XCircle,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubSelect } from './ClubSelect';
import { CLUB_GENRES, ClubCreationRequest, ClubStat } from './ClubTypes';
import { openPdfBlobSafe } from './openPdfBlobSafe';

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
    request_type: 'creation' as 'creation' | 'renewal',
    club_id: '',
    name: '',
    domiciled_at_encgf: true,
    genre: CLUB_GENRES[0],
    slogan: '',
    description: '',
    creation_date: new Date().toISOString().slice(0, 10),
    president_name: '',
    president_cin: '',
    president_email: '',
    president_phone: '',
    instagram_url: '',
    linkedin_url: '',
    founded_year: String(new Date().getFullYear()),
    accent_color: '#0c2340',
    allocated_budget_dh: 15000,
  });
  const [cinCopyFile, setCinCopyFile] = useState<File | null>(null);
  const [membersListFile, setMembersListFile] = useState<File | null>(null);

  const openEdit = (club: ClubStat) => {
    setForm({
      request_type: 'creation',
      club_id: String(club.id),
      name: club.name,
      domiciled_at_encgf: true,
      genre: club.category || CLUB_GENRES[0],
      slogan: club.slogan || '',
      description: club.description || '',
      creation_date: `${club.founded_year || new Date().getFullYear()}-01-01`,
      president_name: club.president_name || '',
      president_cin: '',
      president_email: club.president_email || '',
      president_phone: club.president_phone || '',
      instagram_url: club.instagram_url || '',
      linkedin_url: club.linkedin_url || '',
      founded_year: club.founded_year || '',
      accent_color: club.accent_color || '#0c2340',
      allocated_budget_dh: club.allocated_budget_dh,
    });
    setCinCopyFile(null);
    setMembersListFile(null);
    setEditingClub(club);
  };

  const openCreate = () => {
    setForm({
      request_type: 'creation',
      club_id: '',
      name: '',
      domiciled_at_encgf: true,
      genre: CLUB_GENRES[0],
      slogan: '',
      description: '',
      creation_date: new Date().toISOString().slice(0, 10),
      president_name: '',
      president_cin: '',
      president_email: '',
      president_phone: '',
      instagram_url: '',
      linkedin_url: '',
      founded_year: String(new Date().getFullYear()),
      accent_color: '#0c2340',
      allocated_budget_dh: 15000,
    });
    setCinCopyFile(null);
    setMembersListFile(null);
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
        const fd = new FormData();
        fd.append('request_type', form.request_type);
        if (form.request_type === 'renewal' && form.club_id) {
          fd.append('club_id', form.club_id);
        }
        fd.append('name', form.name.trim());
        fd.append('domiciled_at_encgf', form.domiciled_at_encgf ? '1' : '0');
        fd.append('genre', form.genre);
        fd.append('slogan', form.slogan.trim());
        fd.append('description', form.description.trim());
        fd.append('creation_date', form.creation_date);
        fd.append('president_name', form.president_name.trim());
        fd.append('president_cin', form.president_cin.trim());
        if (form.president_email.trim()) fd.append('president_email', form.president_email.trim());
        fd.append('president_phone', form.president_phone.trim());
        fd.append('instagram_url', form.instagram_url.trim());
        fd.append('linkedin_url', form.linkedin_url.trim());
        fd.append('founded_year', form.creation_date ? form.creation_date.slice(0, 4) : form.founded_year);
        fd.append('accent_color', form.accent_color);
        fd.append('allocated_budget_dh', String(form.allocated_budget_dh));
        if (cinCopyFile) fd.append('cin_copy', cinCopyFile);
        if (membersListFile) fd.append('members_list_file', membersListFile);

        await api.post('/clubs/communication/clubs', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(form.request_type === 'renewal' ? 'Club renouvelé pour 2026/2027 avec succès.' : 'Nouveau club créé avec succès.');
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

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(club)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Modifier
                </button>
                <button
                  type="button"
                  onClick={() => void openPdfBlobSafe(`/clubs/communication/clubs/${club.id}/accreditation-pdf`, `Agrement_${club.name}`)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold transition"
                >
                  <Award className="w-3.5 h-3.5" /> Agrément PDF
                </button>
              </div>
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
                {editingClub ? `Identité — ${editingClub.name}` : 'Création / Renouvellement d’un Club ENCG Fès (2026/2027)'}
              </h3>
              <button
                type="button"
                onClick={() => { setEditingClub(null); setShowCreateModal(false); }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!editingClub && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, request_type: 'creation', club_id: '' })}
                  className={`p-3 rounded-xl border-2 text-left transition ${
                    form.request_type === 'creation'
                      ? 'border-[#0c2340] bg-[#0c2340] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="font-extrabold text-xs">✨ Création</div>
                  <div className={`text-[10px] ${form.request_type === 'creation' ? 'text-amber-200' : 'text-slate-500'}`}>Nouveau club ENCGF</div>
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, request_type: 'renewal' })}
                  className={`p-3 rounded-xl border-2 text-left transition ${
                    form.request_type === 'renewal'
                      ? 'border-[#0c2340] bg-[#0c2340] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="font-extrabold text-xs">🔄 Renouvèlement</div>
                  <div className={`text-[10px] ${form.request_type === 'renewal' ? 'text-amber-200' : 'text-slate-500'}`}>Club existant · 2026/2027</div>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!editingClub && form.request_type === 'renewal' && clubs.length > 0 && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Club existant à renouveler *</label>
                  <ClubSelect
                    searchable
                    value={form.club_id}
                    onChange={(val) => {
                      const found = clubs.find((c) => String(c.id) === val);
                      if (found) {
                        setForm({
                          ...form,
                          club_id: val,
                          name: found.name,
                          genre: found.category || form.genre,
                          slogan: found.slogan || '',
                          description: found.description || '',
                          president_name: found.president_name || '',
                          president_email: found.president_email || '',
                          president_phone: found.president_phone || '',
                        });
                      } else {
                        setForm({ ...form, club_id: val });
                      }
                    }}
                    placeholder="Sélectionner le club à renouveler..."
                    options={clubs.map((c) => ({ value: String(c.id), label: c.name, badge: c.category }))}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Club dénommé *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex: Club Finance & Entrepreneuriat ENCG Fès"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Domicilié à l’ENCGF ? *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, domiciled_at_encgf: true })}
                    className={`py-2 rounded-xl border text-xs font-extrabold transition ${
                      form.domiciled_at_encgf
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                    }`}
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, domiciled_at_encgf: false })}
                    className={`py-2 rounded-xl border text-xs font-extrabold transition ${
                      !form.domiciled_at_encgf
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                    }`}
                  >
                    Non
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Genre / Catégorie *</label>
                <ClubSelect
                  value={form.genre}
                  onChange={(val) => setForm({ ...form, genre: val })}
                  options={CLUB_GENRES.map((g) => ({ value: g, label: g }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Date de création &amp; Couleur</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.accent_color}
                    onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                    className="h-9 w-11 rounded-lg border border-slate-200 cursor-pointer shrink-0"
                  />
                  <input
                    type="date"
                    value={form.creation_date}
                    onChange={(e) => setForm({ ...form, creation_date: e.target.value, founded_year: e.target.value.slice(0, 4) })}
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
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Vocation et missions du club *</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Présentation des objectifs, missions, axes d'action et activités phares du club..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Président(e) — Nom et prénom</label>
                <input
                  value={form.president_name}
                  onChange={(e) => setForm({ ...form, president_name: e.target.value })}
                  placeholder="Nom & Prénom"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Carte d’Identité Nationale N° (CIN)</label>
                <input
                  value={form.president_cin}
                  onChange={(e) => setForm({ ...form, president_cin: e.target.value })}
                  placeholder="Ex: CD123456"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">N° de Téléphone</label>
                <input
                  value={form.president_phone}
                  onChange={(e) => setForm({ ...form, president_phone: e.target.value })}
                  placeholder="06..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Adresse mail académique</label>
                <input
                  type="email"
                  value={form.president_email}
                  onChange={(e) => setForm({ ...form, president_email: e.target.value })}
                  placeholder="prenom.nom@usmba.ac.ma"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              {!editingClub && (
                <>
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                      <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                        Copie CIN Président (PDF / Image)
                      </label>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) => setCinCopyFile(e.target.files?.[0] || null)}
                        className="w-full text-[11px] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-[#0c2340] file:text-white file:text-[10px] file:font-bold cursor-pointer"
                      />
                    </div>
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                          Liste des membres 2026/2027 (PDF/Word)
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const csv = '\uFEFFN°;Nom et Prénom;N° CIN;Niveau;Téléphone;Email Académique\n1;Exemple Étudiant;CD123456;S8 - Finance;0612345678;prenom.nom@usmba.ac.ma\n';
                            const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'Modele_Liste_Membres_Club_ENCGF_2026_2027.csv';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0c2340] dark:text-amber-300 hover:underline shrink-0"
                        >
                          <Download className="w-3 h-3" /> Modèle CSV
                        </button>
                      </div>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.xls,.xlsx"
                        onChange={(e) => setMembersListFile(e.target.files?.[0] || null)}
                        className="w-full text-[11px] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-amber-500 file:text-[#0c2340] file:text-[10px] file:font-extrabold cursor-pointer"
                      />
                    </div>
                  </div>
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
                </>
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
