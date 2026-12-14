import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import QRCode from 'react-qr-code';
import {
  BadgeCheck,
  Camera,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  IdCard,
  Inbox,
  Link2,
  Loader2,
  Mail,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/shared/lib/api';
import PhotoCropperModal from '@/shared/components/ui/PhotoCropperModal';
import { ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import type { DirectorStampData } from '@features/admin/components/DirectorStampPanel';
import CadreGradeCombobox from '../components/CadreGradeCombobox';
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

const STATUS_BADGE: Record<'active' | 'suspended' | 'revoked' | 'expired', { label: string; cls: string }> = {
  active: { label: 'Active', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  suspended: { label: 'Suspendue', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  revoked: { label: 'Révoquée', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  expired: { label: 'Expirée', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

interface StaffCardSubmission {
  id: string;
  last_name: string;
  first_name: string;
  full_name_ar?: string;
  cin: string;
  som_number: string;
  cadre: string;
  cadre_ar?: string;
  service: string;
  workplace?: string;
  email?: string;
  phone?: string;
  photo_url?: string | null;
  submitted_at?: string;
}

function decodeCsvBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function normalizeIdentityKey(val?: string | null): string {
  const cleaned = (val || '').replace(/\s+/g, '').toUpperCase();
  return cleaned === '—' || cleaned === '-' ? '' : cleaned;
}

function isCorruptedPlaceholder(val: string): boolean {
  const trimmed = val.trim();
  return trimmed.length > 0 && /^[\s?\uFFFD]+$/.test(trimmed);
}

function parseCsvRow(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === sep && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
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
  const [showFormQr, setShowFormQr] = useState(false);
  const [downloadingPoster, setDownloadingPoster] = useState(false);
  const [notifyingCardId, setNotifyingCardId] = useState<string | null>(null);

  const { data: directorStamp } = useQuery<DirectorStampData>({
    queryKey: ['admin-director-stamp'],
    queryFn: () =>
      api.get('/admin/director-stamp', { suppressToast: true } as any).then((res) => res.data.data),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: serverRegistry } = useQuery<Record<string, { status?: StaffProCardData['status'] }>>({
    queryKey: ['staff-cards-registry'],
    queryFn: () =>
      api.get('/staff-cards/registry', { suppressToast: true } as any).then((res) => res.data.data || {}),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!serverRegistry) return;
    setSavedCards((prev) =>
      prev.map((card) => {
        const remote = serverRegistry[card.card_number];
        return remote?.status && remote.status !== card.status ? { ...card, status: remote.status } : card;
      })
    );
  }, [serverRegistry]);

  const handleStatusChange = async (card: StaffProCardData, nextStatus: NonNullable<StaffProCardData['status']>) => {
    setSavedCards((prev) => prev.map((c) => (c.id === card.id ? { ...c, status: nextStatus } : c)));
    try {
      await api.post('/staff-cards/status', {
        card_number: card.card_number,
        status: nextStatus,
        last_name: card.last_name,
        first_name: card.first_name,
        som_number: card.som_number,
        cin: card.cin,
        cadre: card.cadre,
        service: card.service,
        valid_until: card.valid_until,
      });
      toast.success(`Statut ${card.card_number} mis à jour (${STATUS_BADGE[nextStatus].label}).`);
    } catch {
      toast.error('Impossible de synchroniser le statut avec le registre.');
    }
  };

  const handleDownloadCsvTemplate = async () => {
    try {
      const response = await api.get('/staff-cards/template-xlsx', { responseType: 'blob' });
      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'modele-cartes-pro-rh.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Modèle Excel (.xlsx) téléchargé — supporte parfaitement le français et l’arabe.');
    } catch {
      toast.error('Impossible de télécharger le modèle Excel.');
    }
  };

  const {
    data: submissionsPayload,
    refetch: refetchSubmissions,
    isFetching: fetchingSubmissions,
  } = useQuery<{ form_token: string; submissions: StaffCardSubmission[] }>({
    queryKey: ['staff-cards-submissions'],
    queryFn: () =>
      api.get('/staff-cards/submissions', { suppressToast: true } as any).then((res) => res.data.data),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });

  const formToken = submissionsPayload?.form_token || '';
  const submissions = submissionsPayload?.submissions || [];
  const publicFormUrl =
    formToken && typeof window !== 'undefined'
      ? `${window.location.origin}/carte-pro/demande/${encodeURIComponent(formToken)}`
      : '';

  const handleCopyFormLink = async () => {
    if (!publicFormUrl) return;
    try {
      await navigator.clipboard.writeText(publicFormUrl);
      toast.success('Lien du formulaire agent copié ! Partagez-le par WhatsApp ou Email.');
    } catch {
      toast.error('Impossible de copier automatiquement. Sélectionnez le lien manuellement.');
    }
  };

  const handleShareWhatsapp = () => {
    if (!publicFormUrl) return;
    const msg = `Bonjour, merci de remplir vos informations (FR + AR) et importer votre photo d'identité 35x45 pour votre Carte Professionnelle ENCG Fès via ce lien sécurisé : ${publicFormUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareEmail = () => {
    if (!publicFormUrl) return;
    const subject = 'Carte Professionnelle ENCG Fès — Formulaire de collecte (Infos & Photo 35×45)';
    const body = `Bonjour,\n\nMerci de renseigner vos informations (en français et en arabe) et de téléverser votre photo d'identité 35×45 mm pour l'établissement de votre Carte Professionnelle ENCG Fès (aucun compte requis) :\n\n${publicFormUrl}\n\nCordialement,\nAdministration — ENCG Fès (USMBA)`;
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleDownloadQrPoster = async () => {
    setDownloadingPoster(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const response = await api.get('/staff-cards/qr-poster-pdf', {
        params: { origin },
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'affiche-a4-qr-cartes-pro-encg.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Affiche A4 PDF téléchargée, prête à imprimer et afficher.');
    } catch {
      toast.error('Impossible de générer l’affiche A4 PDF.');
    } finally {
      setDownloadingPoster(false);
    }
  };

  const handleNotifyReady = async (card: StaffProCardData) => {
    const targetEmail = (card.email || '').trim();
    if (!targetEmail) {
      toast.error('Aucune adresse email renseignée pour cet agent.');
      return;
    }
    setNotifyingCardId(card.id);
    try {
      await api.post('/staff-cards/notify-ready', {
        email: targetEmail,
        full_name: `${card.last_name} ${card.first_name}`.trim(),
        card_number: card.card_number,
        cadre: card.cadre,
      });
      toast.success(`Avis de retrait envoyé par email à ${targetEmail}.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erreur lors de l’envoi de la notification.');
    } finally {
      setNotifyingCardId(null);
    }
  };

  const mapSubmissionToCard = (sub: StaffCardSubmission, seq: number): StaffProCardData => {
    const year = new Date().getFullYear();
    const matchedCadre = CADRES_OPTIONS.find((c) => c.label.toLowerCase() === (sub.cadre || '').toLowerCase());
    return {
      id: `pro-${sub.id}`,
      card_number: `ENCG-PRO-${year}-${String(seq).padStart(4, '0')}`,
      last_name: sub.last_name,
      first_name: sub.first_name,
      full_name_ar: sub.full_name_ar || '',
      cin: sub.cin,
      som_number: sub.som_number,
      cadre: sub.cadre || CADRES_OPTIONS[1].label,
      cadre_ar: sub.cadre_ar || matchedCadre?.ar || '',
      service: sub.service || 'Administration Générale',
      workplace: sub.workplace || 'ENCG Fès — USMBA',
      valid_until: `31/12/${year + 2}`,
      photo_url: sub.photo_url || null,
      status: 'active',
      email: sub.email || '',
    };
  };

  const handleImportSubmission = async (sub: StaffCardSubmission) => {
    const card = mapSubmissionToCard(sub, savedCards.length + 1);
    setSavedCards((prev) => {
      const filtered = prev.filter((c) => c.som_number !== card.som_number && c.cin !== card.cin);
      return [card, ...filtered];
    });
    setDraft(card);
    try {
      await api.delete(`/staff-cards/submissions/${encodeURIComponent(sub.id)}`, { suppressToast: true } as any);
      void refetchSubmissions();
    } catch {
      // keep in batch even if delete fails
    }
    toast.success(`${sub.last_name} ${sub.first_name} ajouté(e) au lot avec sa photo.`);
  };

  const handleImportAllSubmissions = async () => {
    if (submissions.length === 0) return;
    const newCards = submissions.map((sub, i) => mapSubmissionToCard(sub, savedCards.length + i + 1));
    setSavedCards((prev) => [...newCards, ...prev]);
    setDraft(newCards[0]);
    for (const sub of submissions) {
      try {
        await api.delete(`/staff-cards/submissions/${encodeURIComponent(sub.id)}`, { suppressToast: true } as any);
      } catch {
        // continue
      }
    }
    void refetchSubmissions();
    toast.success(`${newCards.length} dossier(s) importé(s) dans le lot d’impression.`);
  };

  const handleDeleteSubmission = async (id: string) => {
    try {
      await api.delete(`/staff-cards/submissions/${encodeURIComponent(id)}`);
      void refetchSubmissions();
      toast.success('Dossier supprimé.');
    } catch {
      toast.error('Impossible de supprimer ce dossier.');
    }
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'xlsx' || ext === 'xls') {
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await api.post('/staff-cards/import-excel', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const rows = (res.data?.data || []) as Array<Record<string, string>>;
        if (rows.length === 0) {
          toast.error('Aucun agent valide trouvé dans le fichier Excel.');
          return;
        }
        const year = new Date().getFullYear();
        const existingCins = new Set(savedCards.map((c) => normalizeIdentityKey(c.cin)).filter(Boolean));
        const existingSoms = new Set(savedCards.map((c) => normalizeIdentityKey(c.som_number)).filter(Boolean));
        const importedExcel: StaffProCardData[] = [];
        let skippedExcel = 0;

        rows.forEach((row, idxRow) => {
          const cinKey = normalizeIdentityKey(row.cin);
          const somKey = normalizeIdentityKey(row.som_number);
          if ((cinKey && existingCins.has(cinKey)) || (somKey && existingSoms.has(somKey))) {
            skippedExcel += 1;
            return;
          }
          if (cinKey) existingCins.add(cinKey);
          if (somKey) existingSoms.add(somKey);
          const cadreVal = row.cadre || CADRES_OPTIONS[1].label;
          const matchedCadre = CADRES_OPTIONS.find((c) => c.label.toLowerCase() === cadreVal.toLowerCase());
          const seq = savedCards.length + importedExcel.length + 1;
          importedExcel.push({
            id: `pro-${Date.now()}-${idxRow}-${seq}`,
            card_number: `ENCG-PRO-${year}-${String(seq).padStart(4, '0')}`,
            last_name: row.last_name || '',
            first_name: row.first_name || '',
            full_name_ar: row.full_name_ar || '',
            cin: row.cin || '',
            som_number: row.som_number || '',
            cadre: cadreVal,
            cadre_ar: row.cadre_ar || matchedCadre?.ar || '',
            service: row.service || 'Administration Générale',
            workplace: 'ENCG Fès — USMBA',
            valid_until: row.valid_until || `31/12/${year + 2}`,
            photo_url: null,
            status: 'active',
          });
        });

        if (importedExcel.length === 0) {
          toast.warning(`Tous les agents du fichier (${skippedExcel}) existent déjà dans le lot (CIN/SOM identique).`);
          return;
        }
        setSavedCards((prev) => [...prev, ...importedExcel]);
        setDraft(importedExcel[0]);
        toast.success(
          skippedExcel > 0
            ? `${importedExcel.length} agent(s) importé(s) · ${skippedExcel} doublon(s) CIN/SOM ignoré(s).`
            : `${importedExcel.length} agent(s) importé(s) depuis Excel (.xlsx) avec accents & arabe intacts.`
        );
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Erreur lors de l’importation Excel.');
      }
      return;
    }

    const buffer = await file.arrayBuffer();
    const text = decodeCsvBuffer(buffer);
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
    if (lines.length < 2) {
      toast.error('Le fichier CSV doit contenir une ligne d’en-tête et au moins un agent.');
      return;
    }
    const sep = lines[0].includes(';') ? ';' : ',';
    const headers = parseCsvRow(lines[0], sep).map((h) => h.toLowerCase());
    const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));
    const iNom = idx(['nom', 'last_name']);
    const iPrenom = idx(['prenom', 'prénom', 'first_name']);
    if (iNom < 0 || iPrenom < 0) {
      toast.error('Colonnes "nom" et "prenom" requises dans le fichier CSV.');
      return;
    }
    const iAr = idx(['nom_ar', 'full_name_ar']);
    const iCin = idx(['cin']);
    const iSom = idx(['som', 'som_number', 'drpp']);
    const iCadre = idx(['cadre', 'grade']);
    const iCadreAr = idx(['cadre_ar']);
    const iSvc = idx(['service']);
    const iValid = idx(['valid_until', 'validite']);

    const year = new Date().getFullYear();
    const existingCins = new Set(savedCards.map((c) => normalizeIdentityKey(c.cin)).filter(Boolean));
    const existingSoms = new Set(savedCards.map((c) => normalizeIdentityKey(c.som_number)).filter(Boolean));
    const imported: StaffProCardData[] = [];
    let skippedCsv = 0;
    let hadCorruptedArabic = false;

    for (let r = 1; r < lines.length; r++) {
      const cols = parseCsvRow(lines[r], sep);
      const last = (cols[iNom] || '').toUpperCase().trim();
      const first = (cols[iPrenom] || '').toUpperCase().trim();
      if (!last || !first) continue;

      const cinVal = iCin >= 0 ? (cols[iCin] || '').toUpperCase() : '';
      const somVal = iSom >= 0 ? cols[iSom] || '' : '';
      const cinKey = normalizeIdentityKey(cinVal);
      const somKey = normalizeIdentityKey(somVal);
      if ((cinKey && existingCins.has(cinKey)) || (somKey && existingSoms.has(somKey))) {
        skippedCsv += 1;
        continue;
      }
      if (cinKey) existingCins.add(cinKey);
      if (somKey) existingSoms.add(somKey);

      const rawCadre = (iCadre >= 0 ? cols[iCadre] : '') || CADRES_OPTIONS[1].label;
      const cadreVal = rawCadre.replace(/(\d)[\uFFFD?]me/gi, '$1ème');
      const matchedCadre = CADRES_OPTIONS.find((c) => c.label.toLowerCase() === cadreVal.toLowerCase());

      const rawNameAr = iAr >= 0 ? cols[iAr] || '' : '';
      const cleanNameAr = isCorruptedPlaceholder(rawNameAr) ? '' : rawNameAr;
      if (rawNameAr && !cleanNameAr) hadCorruptedArabic = true;

      const rawCadreAr = iCadreAr >= 0 ? cols[iCadreAr] || '' : '';
      const cleanCadreAr = isCorruptedPlaceholder(rawCadreAr) ? '' : rawCadreAr;
      if (rawCadreAr && !cleanCadreAr) hadCorruptedArabic = true;

      const seq = savedCards.length + imported.length + 1;
      imported.push({
        id: `pro-${Date.now()}-${r}-${seq}`,
        card_number: `ENCG-PRO-${year}-${String(seq).padStart(4, '0')}`,
        last_name: last,
        first_name: first,
        full_name_ar: cleanNameAr,
        cin: cinVal,
        som_number: somVal,
        cadre: cadreVal,
        cadre_ar: cleanCadreAr || matchedCadre?.ar || '',
        service: (iSvc >= 0 ? cols[iSvc] : '') || 'Administration Générale',
        workplace: 'ENCG Fès — USMBA',
        valid_until: (iValid >= 0 ? cols[iValid] : '') || `31/12/${year + 2}`,
        photo_url: null,
        status: 'active',
      });
    }

    if (imported.length === 0) {
      toast.warning(
        skippedCsv > 0
          ? `Aucun nouvel agent ajouté : ${skippedCsv} doublon(s) CIN/SOM déjà présent(s).`
          : 'Aucun agent valide trouvé dans le CSV.'
      );
      return;
    }
    setSavedCards((prev) => [...prev, ...imported]);
    setDraft(imported[0]);
    const dupSuffix = skippedCsv > 0 ? ` (${skippedCsv} doublon(s) CIN/SOM ignoré(s))` : '';
    if (hadCorruptedArabic) {
      toast.warning(
        `${imported.length} agent(s) importé(s)${dupSuffix}. Excel avait remplacé l’arabe par « ? » : utilisez « Modèle .xlsx » ou le Lien Formulaire Agent.`
      );
    } else {
      toast.success(`${imported.length} agent(s) importé(s) dans le lot${dupSuffix}.`);
    }
  };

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
    const cinKey = normalizeIdentityKey(draft.cin);
    const somKey = normalizeIdentityKey(draft.som_number);
    const dup = savedCards.find(
      (c) =>
        c.id !== draft.id &&
        ((cinKey && normalizeIdentityKey(c.cin) === cinKey) ||
          (somKey && normalizeIdentityKey(c.som_number) === somKey))
    );
    if (dup) {
      toast.error(
        `Doublon bloqué : une carte existe déjà dans le lot pour ${dup.last_name} ${dup.first_name} (CIN: ${dup.cin || '—'} · SOM: ${dup.som_number || '—'}).`
      );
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

        {/* Self-Service Remote Intake Panel (Replaces Google Forms — handles FR+AR + 35x45 Photo) */}
        <section className="bg-card border border-[#006233]/25 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#006233]">
                <Link2 className="w-3.5 h-3.5" />
                <span>Collecte à distance (Formulaire Agent + Photo 35×45)</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Envoyez ce lien par WhatsApp ou Email au personnel : chaque agent remplit ses infos (FR &amp; AR sans bug d’encodage) et recadre sa propre photo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!publicFormUrl}
                onClick={handleCopyFormLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#006233] hover:bg-[#004d28] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                <Copy className="w-3.5 h-3.5" /> Copier le lien
              </button>
              <button
                type="button"
                disabled={!publicFormUrl}
                onClick={handleShareWhatsapp}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Share2 className="w-3.5 h-3.5" /> WhatsApp
              </button>
              <button
                type="button"
                disabled={!publicFormUrl}
                onClick={handleShareEmail}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#133A72] px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5" /> Email
              </button>
              <button
                type="button"
                disabled={!publicFormUrl}
                onClick={() => setShowFormQr((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <QrCode className="w-3.5 h-3.5" /> QR Code
              </button>
              {publicFormUrl && (
                <a
                  href={publicFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background hover:bg-muted px-3 py-1.5 text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Ouvrir
                </a>
              )}
              <button
                type="button"
                onClick={() => void refetchSubmissions()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background hover:bg-muted px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                title="Actualiser les dossiers reçus"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${fetchingSubmissions ? 'animate-spin' : ''}`} />
                <span>{submissions.length} reçu(s)</span>
              </button>
            </div>
          </div>

          {showFormQr && publicFormUrl && (
            <div className="border-t border-border pt-3 flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#FFFDF7] rounded-xl p-4 border border-[#DFA642]/40">
              <div className="flex items-center gap-4">
                <div className="bg-white p-2.5 rounded-xl border border-[#DFA642] shrink-0">
                  <QRCode value={publicFormUrl} size={112} level="M" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#0B1F3F]">
                    QR Code Formulaire Personnel (Scan Smartphone — Sans compte)
                  </div>
                  <p className="text-[11px] text-muted-foreground max-w-md">
                    Affichez ou imprimez ce QR Code : les agents le scannent directement avec leur téléphone pour saisir leurs informations FR/AR et envoyer leur photo 35×45 mm.
                  </p>
                  <div className="text-[10px] font-mono text-[#133A72] break-all">{publicFormUrl}</div>
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={downloadingPoster}
                      onClick={() => void handleDownloadQrPoster()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-60"
                    >
                      {downloadingPoster ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5 text-[#DFA642]" />
                      )}
                      <span>Télécharger Affiche A4 (PDF)</span>
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFormQr(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer self-start"
                aria-label="Fermer QR Code"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {submissions.length > 0 && (
            <div className="border-t border-border pt-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <Inbox className="w-4 h-4 text-[#133A72]" />
                  <span>Dossiers envoyés par le personnel ({submissions.length})</span>
                </span>
                <button
                  type="button"
                  onClick={handleImportAllSubmissions}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#DFA642]" /> Tout importer dans le lot
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-muted/20 p-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {sub.photo_url ? (
                        <img
                          src={sub.photo_url}
                          alt={sub.last_name}
                          className="w-9 aspect-[7/9] rounded border border-[#DFA642] object-cover bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-9 aspect-[7/9] rounded bg-[#0B1F3F] text-[#DFA642] text-xs font-bold flex items-center justify-center shrink-0">
                          {sub.last_name.charAt(0)}{sub.first_name.charAt(0)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground truncate">
                          {sub.last_name} {sub.first_name}
                        </div>
                        {sub.full_name_ar && (
                          <div dir="rtl" className="text-[11px] font-semibold text-[#133A72] truncate">
                            {sub.full_name_ar}
                          </div>
                        )}
                        <div className="text-[10px] font-mono text-muted-foreground truncate">
                          SOM: {sub.som_number} · CIN: {sub.cin}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleImportSubmission(sub)}
                        className="rounded-lg bg-[#006233] hover:bg-[#004d28] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Ajouter
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSubmission(sub.id)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Main Studio Grid: Left Form + Right Live Recto/Verso Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form */}
          <form
            onSubmit={handleSaveToBatch}
            className="xl:col-span-5 bg-card border border-border rounded-2xl p-5 space-y-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground">Informations de l’Agent / Fonctionnaire</h2>
                <p className="text-[11px] text-muted-foreground">Mise à jour instantanée sur l’aperçu Recto &amp; Verso</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  title="Télécharger modèle Excel (.xlsx) compatible Arabe & Français"
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-semibold hover:bg-muted cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#133A72]" /> Modèle .xlsx
                </button>
                <label className="inline-flex items-center gap-1 rounded-lg border border-[#006233]/35 bg-[#F0F9F4] text-[#006233] px-2 py-1.5 text-[11px] font-semibold hover:bg-[#E1F3E8] cursor-pointer">
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Import Excel/CSV
                  <input type="file" accept=".xlsx,.xls,.csv,text/csv" className="hidden" onChange={handleImportCsv} />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(createInitialDraft(savedCards.length + 1));
                    setCustomCadre(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-semibold hover:bg-muted cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Nouveau
                </button>
              </div>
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
                <CadreGradeCombobox
                  value={draft.cadre}
                  valueAr={draft.cadre_ar}
                  isCustom={customCadre}
                  onSelectOption={(opt) => {
                    setCustomCadre(false);
                    setDraft({
                      ...draft,
                      cadre: opt.label,
                      cadre_ar: opt.ar,
                    });
                  }}
                  onSelectCustom={() => setCustomCadre(true)}
                />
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
                      <div className="mt-1 flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`Statut ${card.card_number}`}
                          value={card.status || 'active'}
                          onChange={(e) =>
                            void handleStatusChange(card, e.target.value as NonNullable<StaffProCardData['status']>)
                          }
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                            STATUS_BADGE[card.status || 'active'].cls
                          }`}
                        >
                          <option value="active">Active</option>
                          <option value="suspended">Suspendue</option>
                          <option value="revoked">Révoquée (Perdue/Volée)</option>
                          <option value="expired">Expirée</option>
                        </select>
                        {card.email && (
                          <button
                            type="button"
                            disabled={notifyingCardId === card.id}
                            onClick={() => void handleNotifyReady(card)}
                            title={`Envoyer avis de retrait à ${card.email}`}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#133A72] px-1.5 py-0.5 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            {notifyingCardId === card.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Mail className="w-3 h-3" />
                            )}
                            <span>Notifier prête</span>
                          </button>
                        )}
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
