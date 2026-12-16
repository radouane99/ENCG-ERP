import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Megaphone,
  Monitor,
  Pin,
  PinOff,
  Plus,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@shared/lib/api';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

interface CustomSlide {
  id: string;
  title: string;
  badge: string;
  subtitle: string;
  body: string;
  theme: 'navy' | 'gold' | 'emerald' | 'crimson';
  qr_url: string;
  qr_label: string;
  image_url: string | null;
  is_active: boolean;
}

interface TickerMessage {
  id: string;
  text: string;
  is_active: boolean;
}

interface CampusTvConfig {
  tv_title: string;
  rotation_seconds: number;
  show_club_events: boolean;
  show_admin_notices: boolean;
  show_mobile_app_slide: boolean;
  show_top_clubs_sidebar: boolean;
  show_app_qr_sidebar: boolean;
  show_ticker: boolean;
  pinned_slide_key: string | null;
  custom_slides: CustomSlide[];
  custom_ticker_messages: TickerMessage[];
}

export default function AdminCampusTvManagerPage() {
  const queryClient = useQueryClient();

  const { data: config, isLoading } = useQuery<CampusTvConfig>({
    queryKey: ['admin-campus-tv-config'],
    queryFn: async () => {
      const res = await api.get('/admin/campus-tv/config');
      return res.data?.data;
    },
  });

  // General settings form state
  const [tvTitle, setTvTitle] = useState('');
  const [rotationSeconds, setRotationSeconds] = useState(15);
  const [showClubEvents, setShowClubEvents] = useState(true);
  const [showAdminNotices, setShowAdminNotices] = useState(true);
  const [showMobileAppSlide, setShowMobileAppSlide] = useState(true);
  const [showTopClubs, setShowTopClubs] = useState(true);
  const [showAppQr, setShowAppQr] = useState(true);
  const [showTicker, setShowTicker] = useState(true);
  const [pinnedSlideKey, setPinnedSlideKey] = useState<string>('');
  const [tickerMessages, setTickerMessages] = useState<TickerMessage[]>([]);
  const [newTickerText, setNewTickerText] = useState('');

  // New custom slide form state
  const [slideTitle, setSlideTitle] = useState('');
  const [slideBadge, setSlideBadge] = useState('DIRECTION ENCG FÈS');
  const [slideSubtitle, setSlideSubtitle] = useState('');
  const [slideBody, setSlideBody] = useState('');
  const [slideQrUrl, setSlideQrUrl] = useState('');
  const [slideQrLabel, setSlideQrLabel] = useState('Scannez pour consulter');
  const [slideImage, setSlideImage] = useState<File | null>(null);

  useEffect(() => {
    if (!config) return;
    setTvTitle(config.tv_title || '');
    setRotationSeconds(config.rotation_seconds || 15);
    setShowClubEvents(config.show_club_events !== false);
    setShowAdminNotices(config.show_admin_notices !== false);
    setShowMobileAppSlide(config.show_mobile_app_slide !== false);
    setShowTopClubs(config.show_top_clubs_sidebar !== false);
    setShowAppQr(config.show_app_qr_sidebar !== false);
    setShowTicker(config.show_ticker !== false);
    setPinnedSlideKey(config.pinned_slide_key || '');
    setTickerMessages(config.custom_ticker_messages || []);
  }, [config]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-campus-tv-config'] });
  };

  const saveConfigMutation = useMutation({
    mutationFn: async (payload: Partial<CampusTvConfig>) => {
      const res = await api.put('/admin/campus-tv/config', payload);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Configuration Campus TV enregistrée !');
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’enregistrer la configuration.');
    },
  });

  const addSlideMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('title', slideTitle.trim());
      fd.append('badge', slideBadge.trim());
      fd.append('subtitle', slideSubtitle.trim());
      fd.append('body', slideBody.trim());
      fd.append('qr_url', slideQrUrl.trim());
      fd.append('qr_label', slideQrLabel.trim());
      if (slideImage) {
        fd.append('image', slideImage);
      }
      const res = await api.post('/admin/campus-tv/slides', fd);
      return res.data;
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Diapositive ajoutée !');
      setSlideTitle('');
      setSlideSubtitle('');
      setSlideBody('');
      setSlideQrUrl('');
      setSlideImage(null);
      invalidate();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’ajouter la diapositive.');
    },
  });

  const toggleSlideMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const res = await api.patch(`/admin/campus-tv/slides/${id}`, { is_active });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Visibilité de la diapositive mise à jour.');
      invalidate();
    },
  });

  const reorderSlidesMutation = useMutation({
    mutationFn: async (ordered_ids: string[]) => {
      const res = await api.post('/admin/campus-tv/slides/reorder', { ordered_ids });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Ordre des diapositives mis à jour.');
      invalidate();
    },
  });

  const deleteSlideMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/admin/campus-tv/slides/${id}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Diapositive supprimée.');
      invalidate();
    },
  });

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    saveConfigMutation.mutate({
      tv_title: tvTitle.trim(),
      rotation_seconds: rotationSeconds,
      show_club_events: showClubEvents,
      show_admin_notices: showAdminNotices,
      show_mobile_app_slide: showMobileAppSlide,
      show_top_clubs_sidebar: showTopClubs,
      show_app_qr_sidebar: showAppQr,
      show_ticker: showTicker,
      pinned_slide_key: pinnedSlideKey || null,
      custom_ticker_messages: tickerMessages,
    });
  };

  const handleAddSlide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideTitle.trim()) {
      toast.error('Veuillez saisir un titre pour la diapositive.');
      return;
    }
    addSlideMutation.mutate();
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    const list = [...(config?.custom_slides || [])];
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const temp = list[index];
    list[index] = list[target];
    list[target] = temp;
    reorderSlidesMutation.mutate(list.map((s) => s.id));
  };

  const togglePinSlide = (slideKey: string) => {
    const nextPinned = pinnedSlideKey === slideKey ? null : slideKey;
    setPinnedSlideKey(nextPinned || '');
    saveConfigMutation.mutate({ pinned_slide_key: nextPinned });
  };

  const handleAddTicker = () => {
    if (!newTickerText.trim()) return;
    const updated = [
      ...tickerMessages,
      { id: `tk_${Date.now()}`, text: newTickerText.trim(), is_active: true },
    ];
    setTickerMessages(updated);
    setNewTickerText('');
    saveConfigMutation.mutate({ custom_ticker_messages: updated });
  };

  const handleRemoveTicker = (id: string) => {
    const updated = tickerMessages.filter((t) => t.id !== id);
    setTickerMessages(updated);
    saveConfigMutation.mutate({ custom_ticker_messages: updated });
  };

  const customSlides = config?.custom_slides || [];

  return (
    <div className="space-y-6 pb-16">
      {/* Executive Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#0F2952] to-[#133463] text-white shadow-xl border border-[#DFA642]/30">
        <ZelligeFrieze height={5} />
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/40 px-3 py-0.5 text-[11px] font-extrabold text-[#DFA642] uppercase tracking-wider">
              <KhatamStar className="h-3 w-3" />
              <span>Affichage Dynamique · Hall &amp; Couloirs</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
              <Monitor className="h-6 w-6 text-[#DFA642]" />
              <span>Gestion Campus TV (/campus-tv)</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Organisez l’affichage des écrans TV de l’ENCG Fès : fixez une diapositive, ajoutez vos affiches personnalisées, gérez les blocs visibles et le bandeau FLASH ENCG en direct.
            </p>
          </div>

          <a
            href="/campus-tv"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-[#DFA642] px-5 py-2.5 text-xs font-black text-[#0B1F3F] hover:bg-amber-300 transition-colors shadow-lg shrink-0"
          >
            <ExternalLink className="h-4 w-4" />
            <span>Ouvrir l’Écran TV en Direct</span>
          </a>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-xs text-muted-foreground">
          Chargement de la configuration Campus TV…
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* LEFT 5 COLS: General TV Settings & Blocks + Ticker */}
          <div className="xl:col-span-5 space-y-6">
            <form
              onSubmit={handleSaveGeneral}
              className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2 pb-2 border-b border-border">
                <Sliders className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-extrabold">Réglages &amp; Blocs Affichés</h2>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Titre affiché sur l’en-tête TV</label>
                <input
                  type="text"
                  value={tvTitle}
                  onChange={(e) => setTvTitle(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Vitesse de rotation</label>
                  <select
                    value={rotationSeconds}
                    onChange={(e) => setRotationSeconds(Number(e.target.value))}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value={8}>Rapide (8 secondes)</option>
                    <option value={12}>Dynamique (12 secondes)</option>
                    <option value={15}>Standard (15 secondes)</option>
                    <option value={25}>Confort (25 secondes)</option>
                    <option value={45}>Longue lecture (45 secondes)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Écran Fixe (Épingler)</label>
                  <select
                    value={pinnedSlideKey}
                    onChange={(e) => setPinnedSlideKey(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="">🔄 Rotation automatique</option>
                    <option value="admin-notices">📌 Fixer : Avis &amp; Salles</option>
                    <option value="mobile-app">📌 Fixer : App Mobile QR</option>
                    {customSlides
                      .filter((s) => s.is_active)
                      .map((s) => (
                        <option key={s.id} value={`custom-${s.id}`}>
                          📌 Fixer : {s.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-xs font-bold text-muted-foreground">Blocs visibles sur /campus-tv :</div>
                {[
                  { label: 'Événements & Affiches des Clubs', value: showClubEvents, set: setShowClubEvents },
                  { label: 'Avis Administration & Occupation Salles', value: showAdminNotices, set: setShowAdminNotices },
                  { label: 'Diapositive Promo App Mobile (.APK)', value: showMobileAppSlide, set: setShowMobileAppSlide },
                  { label: 'Podium Top 3 Clubs (colonne droite)', value: showTopClubs, set: setShowTopClubs },
                  { label: 'Carte QR Télécharger App (colonne droite)', value: showAppQr, set: setShowAppQr },
                  { label: 'Bandeau Défilant FLASH ENCG (bas d’écran)', value: showTicker, set: setShowTicker },
                ].map((toggle) => (
                  <label
                    key={toggle.label}
                    className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <span>{toggle.label}</span>
                    <input
                      type="checkbox"
                      checked={toggle.value}
                      onChange={(e) => toggle.set(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-[#0c2340]"
                    />
                  </label>
                ))}
              </div>

              <button
                type="submit"
                disabled={saveConfigMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0c2340] px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-[#13325b] cursor-pointer disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{saveConfigMutation.isPending ? 'Enregistrement…' : 'Enregistrer la configuration TV'}</span>
              </button>
            </form>

            {/* Custom FLASH ENCG Ticker Messages */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3.5">
              <div className="flex items-center gap-2 pb-2 border-b border-border">
                <Megaphone className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-extrabold">Bandeau Défilant « FLASH ENCG »</h2>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTickerText}
                  onChange={(e) => setNewTickerText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTicker();
                    }
                  }}
                  placeholder="Ex. 📅 Remise des diplômes vendredi à 15h — Amphi A"
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddTicker}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#DFA642] px-3.5 py-2 text-xs font-black text-[#0B1F3F] hover:bg-amber-300 cursor-pointer shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Ajouter</span>
                </button>
              </div>

              <div className="space-y-2">
                {tickerMessages.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Aucun message flash personnalisé (le bandeau affiche automatiquement les avis &amp; clubs).
                  </p>
                ) : (
                  tickerMessages.map((tm) => (
                    <div
                      key={tm.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground">{tm.text}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTicker(tm.id)}
                        className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer shrink-0"
                        title="Supprimer ce flash"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* RIGHT 7 COLS: Add & Organize Custom Slides */}
          <div className="xl:col-span-7 space-y-6">
            {/* Create Custom Slide Form */}
            <form
              onSubmit={handleAddSlide}
              className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2 pb-2 border-b border-border">
                <Plus className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-extrabold">Ajouter une Diapositive / Affiche sur Campus TV</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Titre principal *</label>
                  <input
                    type="text"
                    required
                    value={slideTitle}
                    onChange={(e) => setSlideTitle(e.target.value)}
                    placeholder="Ex. Conférence Internationale Finance & IA"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Badge catégorie</label>
                  <input
                    type="text"
                    value={slideBadge}
                    onChange={(e) => setSlideBadge(e.target.value)}
                    placeholder="Ex. DIRECTION, EXAMENS, CONFÉRENCE"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Sous-titre / Date &amp; Lieu</label>
                <input
                  type="text"
                  value={slideSubtitle}
                  onChange={(e) => setSlideSubtitle(e.target.value)}
                  placeholder="Ex. Jeudi 18 Décembre à 10h00 · Amphithéâtre A"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Description affichée sur l’écran</label>
                <textarea
                  rows={3}
                  value={slideBody}
                  onChange={(e) => setSlideBody(e.target.value)}
                  placeholder="Texte court et lisible de loin sur les écrans du hall…"
                  className="w-full rounded-xl border border-border bg-background p-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Affiche / Image (optionnel, max 6 Mo)</label>
                  <label className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-3 py-2 text-xs cursor-pointer hover:bg-muted/50">
                    <ImageIcon className="h-4 w-4 text-primary shrink-0" />
                    <span className="truncate">
                      {slideImage ? slideImage.name : 'Choisir une image JPG/PNG/WebP…'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setSlideImage(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Lien QR Code (optionnel)</label>
                  <input
                    type="url"
                    value={slideQrUrl}
                    onChange={(e) => setSlideQrUrl(e.target.value)}
                    placeholder="https://erp.irsale.fr/..."
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {slideQrUrl.trim() && (
                <div>
                  <label className="block text-xs font-bold mb-1">Texte sous le QR Code</label>
                  <input
                    type="text"
                    value={slideQrLabel}
                    onChange={(e) => setSlideQrLabel(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={addSlideMutation.isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0c2340] px-5 py-2.5 text-xs font-bold text-amber-300 hover:bg-[#13325b] cursor-pointer disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>{addSlideMutation.isPending ? 'Publication…' : 'Publier sur Campus TV'}</span>
              </button>
            </form>

            {/* Organized List of Custom Slides */}
            <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
              <div className="p-4 border-b border-border flex items-center justify-between">
                <h2 className="text-sm font-extrabold">
                  Diapositives Personnalisées ({customSlides.length})
                </h2>
                <span className="text-xs text-muted-foreground">
                  Utilisez ↑ / ↓ pour organiser l’ordre de passage
                </span>
              </div>

              <div className="divide-y divide-border">
                {customSlides.length === 0 ? (
                  <div className="p-10 text-center text-xs text-muted-foreground">
                    Aucune diapositive personnalisée pour le moment. Ajoutez une affiche ou une annonce ci-dessus !
                  </div>
                ) : (
                  customSlides.map((slide, idx) => {
                    const isPinned = pinnedSlideKey === `custom-${slide.id}`;
                    return (
                      <div
                        key={slide.id}
                        className={cn(
                          'p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                          !slide.is_active && 'opacity-55'
                        )}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {slide.image_url ? (
                            <img
                              src={slide.image_url}
                              alt={slide.title}
                              className="h-14 w-20 rounded-xl object-cover border border-border shrink-0"
                            />
                          ) : (
                            <div className="h-14 w-20 rounded-xl bg-[#0c2340] text-amber-300 flex items-center justify-center shrink-0">
                              <Monitor className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-extrabold text-primary uppercase">
                                {slide.badge}
                              </span>
                              {isPinned && (
                                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#0B1F3F]">
                                  📌 FIXÉE SUR TV
                                </span>
                              )}
                            </div>
                            <div className="font-bold text-sm text-foreground truncate mt-0.5">
                              {slide.title}
                            </div>
                            {slide.subtitle && (
                              <div className="text-xs text-muted-foreground truncate">
                                {slide.subtitle}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSlide(idx, -1)}
                            title="Monter"
                            className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === customSlides.length - 1}
                            onClick={() => moveSlide(idx, 1)}
                            title="Descendre"
                            className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePinSlide(`custom-${slide.id}`)}
                            title={isPinned ? 'Libérer la rotation' : 'Fixer cette diapositive sur la TV'}
                            className={cn(
                              'p-2 rounded-lg border cursor-pointer',
                              isPinned
                                ? 'bg-amber-400 text-[#0B1F3F] border-amber-500'
                                : 'border-border hover:bg-muted'
                            )}
                          >
                            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              toggleSlideMutation.mutate({ id: slide.id, is_active: !slide.is_active })
                            }
                            title={slide.is_active ? 'Masquer' : 'Afficher'}
                            className="p-2 rounded-lg border border-border hover:bg-muted cursor-pointer"
                          >
                            {slide.is_active ? <Eye className="h-3.5 w-3.5 text-emerald-600" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSlideMutation.mutate(slide.id)}
                            title="Supprimer"
                            className="p-2 rounded-lg border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
