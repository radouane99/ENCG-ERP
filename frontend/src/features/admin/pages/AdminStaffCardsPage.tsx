import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Camera,
  FileDown,
  IdCard,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/shared/lib/api';
import PhotoCropperModal from '@/shared/components/ui/PhotoCropperModal';
import { ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import type { DirectorStampData } from '@features/admin/components/DirectorStampPanel';
import {
  OfficialStaffCardRecto,
  OfficialStaffCardVerso,
  type StaffProCardData,
} from '../components/OfficialStaffProCard';

const CADRES_OPTIONS = [
  { label: 'Administrateur 1er Grade', ar: 'متصرف من الدرجة الأولى' },
  { label: 'Administrateur 2ème Grade', ar: 'متصرف من الدرجة الثانية' },
  { label: 'Administrateur 3ème Grade', ar: 'متصرف من الدرجة الثالثة' },
  { label: 'Technicien 1er Grade', ar: 'تقني من الدرجة الأولى' },
  { label: 'Technicien 2ème Grade', ar: 'تقني من الدرجة الثانية' },
  { label: 'Technicien 3ème Grade', ar: 'تقني من الدرجة الثالثة' },
  { label: "Ingénieur d'État 1er Grade", ar: 'مهندس دولة من الدرجة الأولى' },
  { label: 'Adjoint Administratif', ar: 'مساعد إداري' },
  { label: 'Adjoint Technique', ar: 'مساعد تقني' },
  { label: "Professeur de l'Enseignement Supérieur (PES)", ar: 'أستاذ التعليم العالي' },
  { label: 'Maître de Conférences (MC)', ar: 'أستاذ محاضر' },
];

const STORAGE_KEY = 'encg_staff_pro_cards_v1';

function createInitialDraft(seq = 1): StaffProCardData {
  const year = new Date().getFullYear();
  return {
    id: `pro-${Date.now()}-${seq}`,
    card_number: `ENCG-PRO-${year}-${String(seq).padStart(4, '0')}`,
    last_name: '',
    first_name: '',
    full_name_ar: '',
    cin: '',
    som_number: '',
    cadre: CADRES_OPTIONS[1].label,
    cadre_ar: CADRES_OPTIONS[1].ar,
    service: 'Administration Générale',
    workplace: 'ENCG Fès — USMBA',
    valid_until: `31/12/${year + 2}`,
    photo_url: null,
  };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier photo.'));
    reader.readAsDataURL(file);
  });
}

export default function AdminStaffCardsPage() {
  const [savedCards, setSavedCards] = useState<StaffProCardData[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StaffProCardData[]) : [];
    } catch {
      return [];
    }
  });

  const [draft, setDraft] = useState<StaffProCardData>(() => createInitialDraft(1));
  const [customCadre, setCustomCadre] = useState(false);
  const [printLayout, setPrintLayout] = useState<'cr80_duplex' | 'a4_sheet'>('cr80_duplex');
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printQueue, setPrintQueue] = useState<StaffProCardData[] | null>(null);

  const { data: directorStamp } = useQuery<DirectorStampData>({
    queryKey: ['admin-director-stamp'],
    queryFn: () =>
      api.get('/admin/director-stamp', { suppressToast: true } as any).then((res) => res.data.data),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedCards));
    } catch {
      // ignore quota error
    }
  }, [savedCards]);

  const handleSaveToBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.last_name.trim() || !draft.first_name.trim()) {
      toast.error('Veuillez saisir au minimum le Nom et le Prénom.');
      return;
    }
    setSavedCards((prev) => {
      const exists = prev.some((c) => c.id === draft.id);
      if (exists) {
        return prev.map((c) => (c.id === draft.id ? draft : c));
      }
      return [draft, ...prev];
    });
    toast.success(`Carte ajoutée au lot (${draft.last_name.toUpperCase()} ${draft.first_name}).`);
    setDraft(createInitialDraft(savedCards.length + 2));
    setCustomCadre(false);
  };

  const handleExportPdf = async (cardsToExport: StaffProCardData[]) => {
    const valid = cardsToExport.filter((c) => c.last_name.trim() || c.first_name.trim());
    if (valid.length === 0) {
      toast.error('Saisissez les informations de l’agent ou sélectionnez une carte du lot.');
      return;
    }
    setExportingPdf(true);
    try {
      const res = await api.post(
        '/staff-cards/export-pdf',
        {
          cards: valid,
          layout: printLayout,
        },
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download =
        printLayout === 'cr80_duplex'
          ? `cartes-pro-cr80-paysage-${valid.length}.pdf`
          : `planche-a4-cartes-pro-${valid.length}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast.success(
        printLayout === 'cr80_duplex'
          ? `PDF Carte Professionnelle généré (${valid.length} carte(s) · P1 Recto · P2 Verso).`
          : `Planche PDF A4 Paysage générée (${valid.length} carte(s)).`
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erreur lors de la génération du PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  const triggerDirectPrint = (cardsToPrint: StaffProCardData[]) => {
    const valid = cardsToPrint.filter((c) => c.last_name.trim() || c.first_name.trim());
    if (valid.length === 0) {
      toast.error('Saisissez les informations de la carte avant impression.');
      return;
    }
    setPrintQueue(valid);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => setPrintQueue(null), 500);
    }, 120);
  };

  const currentPreview: StaffProCardData = {
    ...draft,
    last_name: draft.last_name || 'BENALI',
    first_name: draft.first_name || 'KARIM',
    full_name_ar: draft.full_name_ar || 'بنعلي كريم',
    cin: draft.cin || 'CD458912',
    som_number: draft.som_number || '1842930',
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        {/* Institutional Hero Banner */}
        <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#133A72] to-[#0B1F3F] text-white border border-[#C88A1B]/25 shadow-sm">
          <ZelligeFrieze />
          <ZelligeCornerWatermark side="end" inverted />

          <div className="relative z-10 p-6 md:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#DFA642] border border-[#DFA642]/30">
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>Royaume du Maroc · MESRSI · ENCG Fès</span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white">
                Cartes Professionnelles — Personnel Administratif &amp; Technique
              </h1>
              <p className="text-xs md:text-sm text-blue-100/85 max-w-2xl">
                Édition libre (aucune inscription en base requise) : saisissez le Nom, Prénom, CIN, N° SOM/DRPP, Cadre et photo 35×45 mm pour générer immédiatement la carte officielle sur PVC blanc.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/admin/student-cards"
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-semibold text-white border border-white/20 transition-colors"
              >
                <IdCard className="w-4 h-4 text-[#DFA642]" />
                <span>Cartes Étudiants PVC</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Main Studio Grid: Left Form + Right Live Recto/Verso Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form */}
          <form
            onSubmit={handleSaveToBatch}
            className="xl:col-span-5 bg-card border border-border rounded-2xl p-5 space-y-4 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground">Informations de l’Agent / Fonctionnaire</h2>
                <p className="text-[11px] text-muted-foreground">Mise à jour instantanée sur l’aperçu Recto &amp; Verso</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraft(createInitialDraft(savedCards.length + 1));
                  setCustomCadre(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Nouveau
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Nom *</span>
                <input
                  type="text"
                  required
                  value={draft.last_name}
                  onChange={(e) => setDraft({ ...draft, last_name: e.target.value })}
                  placeholder="Ex : BENALI"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold uppercase"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Prénom *</span>
                <input
                  type="text"
                  required
                  value={draft.first_name}
                  onChange={(e) => setDraft({ ...draft, first_name: e.target.value })}
                  placeholder="Ex : KARIM"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold uppercase"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase text-muted-foreground">Nom complet en Arabe (optionnel)</span>
              <input
                type="text"
                dir="rtl"
                value={draft.full_name_ar || ''}
                onChange={(e) => setDraft({ ...draft, full_name_ar: e.target.value })}
                placeholder="مثال : بنعلي كريم"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">C.I.N *</span>
                <input
                  type="text"
                  required
                  value={draft.cin}
                  onChange={(e) => setDraft({ ...draft, cin: e.target.value.toUpperCase() })}
                  placeholder="Ex : CD458912"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-bold uppercase"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">N° SOM / PPR (DRPP) *</span>
                <input
                  type="text"
                  required
                  value={draft.som_number}
                  onChange={(e) => setDraft({ ...draft, som_number: e.target.value })}
                  placeholder="Ex : 1842930"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-bold"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Cadre / Grade (الإطار)</span>
                <button
                  type="button"
                  onClick={() => setCustomCadre((v) => !v)}
                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  {customCadre ? 'Choisir dans la liste' : 'Saisie libre'}
                </button>
              </div>
              {customCadre ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={draft.cadre}
                    onChange={(e) => setDraft({ ...draft, cadre: e.target.value })}
                    placeholder="Cadre (FR)"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    dir="rtl"
                    value={draft.cadre_ar || ''}
                    onChange={(e) => setDraft({ ...draft, cadre_ar: e.target.value })}
                    placeholder="الإطار (AR)"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                  />
                </div>
              ) : (
                <select
                  value={draft.cadre}
                  onChange={(e) => {
                    const found = CADRES_OPTIONS.find((opt) => opt.label === e.target.value);
                    setDraft({
                      ...draft,
                      cadre: e.target.value,
                      cadre_ar: found?.ar || '',
                    });
                  }}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                >
                  {CADRES_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.label}>
                      {opt.label} — {opt.ar}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Service / Fonction</span>
                <input
                  type="text"
                  value={draft.service}
                  onChange={(e) => setDraft({ ...draft, service: e.target.value })}
                  placeholder="Ex : Service de la Scolarité"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Lieu d’affectation</span>
                <input
                  type="text"
                  value={draft.workplace}
                  onChange={(e) => setDraft({ ...draft, workplace: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">N° Carte</span>
                <input
                  type="text"
                  value={draft.card_number}
                  onChange={(e) => setDraft({ ...draft, card_number: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-bold"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Validité</span>
                <input
                  type="text"
                  value={draft.valid_until}
                  onChange={(e) => setDraft({ ...draft, valid_until: e.target.value })}
                  placeholder="31/12/2027"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-semibold"
                />
              </label>
            </div>

            {/* Photo Upload with 35x45 Auto-Cropper */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-3">
              <div className="flex items-center gap-3">
                {draft.photo_url ? (
                  <img
                    src={draft.photo_url}
                    alt="Portrait"
                    className="w-10 aspect-[7/9] rounded border border-[#DFA642] object-cover bg-white"
                  />
                ) : (
                  <div className="w-10 aspect-[7/9] rounded border border-border bg-white flex items-center justify-center text-muted-foreground">
                    <Camera className="w-4 h-4" />
                  </div>
                )}
                <div>
                  <div className="text-xs font-bold text-foreground">Photo d’identité (35 × 45 mm)</div>
                  <div className="text-[11px] text-muted-foreground">Recadrage biométrique automatique 7:9</div>
                </div>
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3F] hover:bg-[#133A72] px-3 py-2 text-xs font-semibold text-white cursor-pointer transition-colors">
                <Camera className="w-3.5 h-3.5 text-[#DFA642]" />
                <span>{draft.photo_url ? 'Changer' : 'Importer photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setCropFile(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#006233] hover:bg-[#004d28] px-4 py-2.5 text-xs font-bold text-white cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter au lot d’impression</span>
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => handleExportPdf([currentPreview])}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#133A72] hover:bg-[#0B1F3F] px-4 py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {exportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4 text-[#DFA642]" />}
                <span>Générer PDF</span>
              </button>
            </div>
          </form>

          {/* Right Live Preview Studio */}
          <section className="xl:col-span-7 bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-muted/20">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Aperçu Carte Officielle de l’État — PVC Blanc (85,6 × 54 mm)
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Logos MESRSI + ENCG Fès · Rubans Rouge &amp; Vert du Royaume · Filigrane Zellige
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Format d’impression"
                  value={printLayout}
                  onChange={(e) => setPrintLayout(e.target.value as 'cr80_duplex' | 'a4_sheet')}
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="cr80_duplex">Imprimante PVC (P1 Recto · P2 Verso)</option>
                  <option value="a4_sheet">Planche A4 Paysage</option>
                </select>
                <button
                  type="button"
                  onClick={() => triggerDirectPrint([currentPreview])}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card hover:bg-muted px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#133A72]" />
                  <span>Imprimer direct</span>
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 bg-slate-100/85 dark:bg-[#081222]/85 space-y-6">
              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Recto · Face Officielle MESRSI / ENCG Fès
                </span>
                <OfficialStaffCardRecto staff={currentPreview} directorStamp={directorStamp} size="display" />
              </div>

              <div className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Verso · Mention Légale Bilingue
                </span>
                <OfficialStaffCardVerso staff={currentPreview} size="display" />
              </div>
            </div>
          </section>
        </div>

        {/* Saved Batch Queue */}
        {savedCards.length > 0 && (
          <section className="bg-card border border-border rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Lot de Cartes Professionnelles prêtes ({savedCards.length})
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Cliquez sur une ligne pour la modifier, ou exportez tout le lot en PDF CR80 / A4 Paysage.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => handleExportPdf(savedCards)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  <FileDown className="w-4 h-4 text-[#DFA642]" />
                  <span>Exporter tout le lot PDF ({savedCards.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerDirectPrint(savedCards)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card hover:bg-muted px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimer le lot ({savedCards.length})</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedCards.map((card) => (
                <div
                  key={card.id}
                  onClick={() => setDraft(card)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:border-primary/40 hover:bg-muted/30 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {card.photo_url ? (
                      <img src={card.photo_url} alt={card.last_name} className="w-9 aspect-[7/9] rounded border border-[#DFA642] object-cover bg-white shrink-0" />
                    ) : (
                      <div className="w-9 aspect-[7/9] rounded bg-[#0B1F3F] text-[#DFA642] text-xs font-bold flex items-center justify-center shrink-0">
                        {card.last_name.charAt(0)}{card.first_name.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground truncate">
                        {card.last_name.toUpperCase()} {card.first_name.toUpperCase()}
                      </div>
                      <div className="text-[11px] font-semibold text-[#006233] truncate">{card.cadre}</div>
                      <div className="text-[10px] font-mono text-muted-foreground">
                        SOM: {card.som_number || '—'} · CIN: {card.cin || '—'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSavedCards((prev) => prev.filter((item) => item.id !== card.id));
                    }}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Retirer du lot"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {cropFile && (
          <PhotoCropperModal
            file={cropFile}
            onCancel={() => setCropFile(null)}
            onApply={async (croppedFile) => {
              setCropFile(null);
              const dataUri = await fileToDataUrl(croppedFile);
              setDraft((prev) => ({ ...prev, photo_url: dataUri }));
              toast.success('Photo 35×45 mm appliquée.');
            }}
          />
        )}
      </div>

      {/* Native CR80 Direct Print Portal */}
      {printQueue &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="encg-pvc-print-root" className="hidden print:block bg-white">
            <style>{`
              @media print {
                @page { size: 85.6mm 54mm; margin: 0; }
                body > *:not(#encg-pvc-print-root) { display: none !important; }
                #encg-pvc-print-root { display: block !important; width: 85.6mm !important; margin: 0 !important; padding: 0 !important; }
                .encg-pvc-print-face { width: 85.6mm; height: 54mm; page-break-after: always; break-after: page; overflow: hidden; }
                .encg-pvc-print-face:last-child { page-break-after: auto; break-after: auto; }
              }
            `}</style>
            {printQueue.map((item) => (
              <React.Fragment key={item.id}>
                <div className="encg-pvc-print-face">
                  <OfficialStaffCardRecto staff={item} directorStamp={directorStamp} size="print" />
                </div>
                <div className="encg-pvc-print-face">
                  <OfficialStaffCardVerso staff={item} size="print" />
                </div>
              </React.Fragment>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}
