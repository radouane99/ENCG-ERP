import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Plus, Send, Trash2 } from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import type { ClubAnnualProgram, ClubStat, PlannedActivityItem } from '@features/admin/components/clubs/ClubTypes';

interface Props {
  club: ClubStat;
  programs: ClubAnnualProgram[];
  canManage: boolean;
  onRefresh: () => Promise<void>;
}

const ACTIVITY_TYPES = ['Culturelle', 'Sportive', 'Professionnelle', 'Humanitaire', 'Artistique', 'Débat'];

const makeEmptyActivity = (): PlannedActivityItem => ({
  title: '',
  theme: '',
  type: 'Professionnelle',
  objectives: '',
  description: '',
  has_sponsors: false,
  sponsors: '',
  supervisor_name: '',
  speakers_text: '',
  event_date: new Date().toISOString().slice(0, 10),
  duration_label: 'Demi-journée (4h)',
  target_audience: 'Étudiants ENCG Fès',
  expected_impact: '',
  location: 'Amphithéâtre A',
});

export const ClubAnnualProgramTab: React.FC<Props> = ({ club, programs, canManage, onRefresh }) => {
  const [saving, setSaving] = useState(false);
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [clubFoundedDate, setClubFoundedDate] = useState(club.founded_year || '');
  const [clubVocation, setClubVocation] = useState(club.category || '');
  const [membersSummary, setMembersSummary] = useState('');
  const [presidentName, setPresidentName] = useState(club.president_name || '');
  const [presidentPhone, setPresidentPhone] = useState(club.president_phone || '');
  const [presidentEmail, setPresidentEmail] = useState(club.president_email || '');
  const [items, setItems] = useState<PlannedActivityItem[]>([makeEmptyActivity()]);

  const updateItem = <K extends keyof PlannedActivityItem>(idx: number, key: K, val: PlannedActivityItem[K]) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [key]: val } : it)));
  };

  const addItem = () => {
    if (items.length >= 12) return;
    setItems((prev) => [...prev, makeEmptyActivity()]);
  };

  const removeItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/student/clubs/my-club/annual-program', {
        academic_year: academicYear,
        club_founded_date: clubFoundedDate,
        club_vocation: clubVocation,
        members_summary: membersSummary,
        president_name: presidentName,
        president_phone: presidentPhone,
        president_email: presidentEmail,
        planned_activities: items,
      });
      toast.success(res.data?.message || 'Programme annuel transmis au Service Communication !');
      setMembersSummary('');
      setItems([makeEmptyActivity()]);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Veuillez vérifier tous les champs obligatoires.');
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = (s: ClubAnnualProgram['status']) => {
    if (s === 'approved') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
    if (s === 'changes_requested') return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    if (s === 'rejected') return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
    return 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300';
  };

  const statusLabel = (s: ClubAnnualProgram['status']) => {
    if (s === 'approved') return 'Approuvé & Importé ✓';
    if (s === 'changes_requested') return 'Complément demandé';
    if (s === 'rejected') return 'Refusé';
    return 'En attente de validation';
  };

  return (
    <div className="space-y-6">
      {/* Header info */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0c2340] to-[#173b6c] text-white p-5 border-l-4 border-amber-400">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
          <ClipboardList className="w-4 h-4" /> Formulaire Officiel ENCG Fès (Remplace Google Forms)
        </div>
        <h2 className="text-lg font-extrabold mt-1">Activités Para-Estudiantines — Programme Annuel</h2>
        <p className="text-xs text-slate-200 mt-1">
          Renseignez la fiche de votre club ainsi que l’ensemble des activités prévues pour l’année universitaire.
          Dès validation par l’Agent Communication, toutes les activités seront automatiquement intégrées dans votre espace et dans le calendrier campus.
        </p>
      </div>

      {/* Existing Submissions */}
      {programs.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Programmes Annuels déjà soumis ({programs.length})
          </div>
          <div className="space-y-2.5">
            {programs.map((p) => (
              <div key={p.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold">
                    Programme {p.academic_year} · {p.planned_activities.length} activité(s) déclarée(s)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Soumis le {new Date(p.created_at).toLocaleDateString('fr-FR')} par {p.president_name}
                  </div>
                  {p.admin_note && (
                    <div className="text-xs text-amber-700 dark:text-amber-300 font-semibold mt-1">
                      Note Agent Com : {p.admin_note}
                    </div>
                  )}
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${statusBadge(p.status)}`}>
                  {statusLabel(p.status)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submission Form */}
      {canManage && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-6 shadow-sm">
          <div className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300 border-b border-slate-200 dark:border-slate-800 pb-2">
              1. Identification du Club &amp; Bureau
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Club dénommé *</label>
                <input
                  disabled
                  value={club.name}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Année universitaire *</label>
                <input
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Date de création du club</label>
                <input
                  value={clubFoundedDate}
                  onChange={(e) => setClubFoundedDate(e.target.value)}
                  placeholder="Ex: 2018 ou 15/10/2021"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Vocation du club</label>
                <input
                  value={clubVocation}
                  onChange={(e) => setClubVocation(e.target.value)}
                  placeholder="Social, humanitaire, entrepreneuriat, art..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Nom &amp; Prénom du Président *</label>
                <input
                  required
                  value={presidentName}
                  onChange={(e) => setPresidentName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Téléphone du Président *</label>
                <input
                  required
                  value={presidentPhone}
                  onChange={(e) => setPresidentPhone(e.target.value)}
                  placeholder="06XXXXXXXX"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Adresse mail académique *</label>
                <input
                  required
                  type="email"
                  value={presidentEmail}
                  onChange={(e) => setPresidentEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Membres du club (Liste &amp; effectif) *</label>
                <textarea
                  required
                  rows={2}
                  value={membersSummary}
                  onChange={(e) => setMembersSummary(e.target.value)}
                  placeholder="Noms des membres du bureau et effectif total du club..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300">
                2. Activités Prévues au Programme ({items.length})
              </div>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold transition"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter une activité
              </button>
            </div>

            {items.map((item, idx) => (
              <div key={idx} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#0c2340] text-amber-300 text-[11px] font-extrabold">
                    Activité #{idx + 1}
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Retirer
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Nom de l’activité *</label>
                    <input
                      required
                      value={item.title}
                      onChange={(e) => updateItem(idx, 'title', e.target.value)}
                      placeholder="Ex: Forum Entrepreneuriat & Innovation"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Thème de l’activité *</label>
                    <input
                      required
                      value={item.theme}
                      onChange={(e) => updateItem(idx, 'theme', e.target.value)}
                      placeholder="Ex: IA et FinTech au Maroc"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Type d’activité *</label>
                    <select
                      value={item.type}
                      onChange={(e) => updateItem(idx, 'type', e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                    >
                      {ACTIVITY_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Date prévue *</label>
                      <input
                        required
                        type="date"
                        value={item.event_date}
                        onChange={(e) => updateItem(idx, 'event_date', e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Durée *</label>
                      <input
                        required
                        value={item.duration_label}
                        onChange={(e) => updateItem(idx, 'duration_label', e.target.value)}
                        placeholder="Ex: 1 jour"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Cible de l’activité *</label>
                    <input
                      required
                      value={item.target_audience}
                      onChange={(e) => updateItem(idx, 'target_audience', e.target.value)}
                      placeholder="Étudiants ENCG, Lauréats, Grand public..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Encadrant de l’activité</label>
                    <input
                      value={item.supervisor_name || ''}
                      onChange={(e) => updateItem(idx, 'supervisor_name', e.target.value)}
                      placeholder="Pr. Nom Prénom"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Sponsors *</label>
                    <div className="flex items-center gap-3">
                      <select
                        value={item.has_sponsors ? 'yes' : 'no'}
                        onChange={(e) => updateItem(idx, 'has_sponsors', e.target.value === 'yes')}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                      >
                        <option value="no">Non</option>
                        <option value="yes">Oui</option>
                      </select>
                      {item.has_sponsors && (
                        <input
                          value={item.sponsors || ''}
                          onChange={(e) => updateItem(idx, 'sponsors', e.target.value)}
                          placeholder="Liste des sponsors..."
                          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                        />
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Lieu souhaité</label>
                    <input
                      value={item.location || ''}
                      onChange={(e) => updateItem(idx, 'location', e.target.value)}
                      placeholder="Amphithéâtre A / Salle / Externe"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Intervenants internes ou externes (Noms, statut, pays d’origine, établissement)
                    </label>
                    <input
                      value={item.speakers_text || ''}
                      onChange={(e) => updateItem(idx, 'speakers_text', e.target.value)}
                      placeholder="Ex: M. Karim Alaoui — Directeur FinTech, Maroc, Attijariwafa Bank..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Objectifs de l’activité *</label>
                    <textarea
                      required
                      rows={2}
                      value={item.objectives}
                      onChange={(e) => updateItem(idx, 'objectives', e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Description de l’activité *</label>
                    <textarea
                      required
                      rows={2}
                      value={item.description}
                      onChange={(e) => updateItem(idx, 'description', e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Résultats et impact de l’événement (impact social, soft-skills, impact marketing...) *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={item.expected_impact}
                      onChange={(e) => updateItem(idx, 'expected_impact', e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#163a69] text-amber-300 text-xs font-extrabold shadow disabled:opacity-50 transition"
            >
              {saving ? <CheckCircle2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {saving ? 'Transmission en cours...' : `Soumettre le Programme Annuel (${items.length} activité${items.length > 1 ? 's' : ''})`}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
