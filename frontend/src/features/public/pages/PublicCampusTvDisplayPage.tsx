import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  BellRing,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  QrCode,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  WifiOff,
} from 'lucide-react';
import api from '@shared/lib/api';
import {
  KhatamStar,
  ZelligeCornerWatermark,
  ZelligeFrieze,
} from '@shared/components/layout/FassiZelligeMotifs';
import SystemBroadcastBanner from '@shared/components/layout/SystemBroadcastBanner';

interface TvEvent {
  id: string;
  title: string;
  club_name: string;
  club_logo_url: string | null;
  event_date: string;
  start_time: string;
  location: string;
  poster_url: string | null;
  checkin_url: string | null;
  participants_count: number;
}

interface TvClub {
  id: number;
  name: string;
  category: string;
  logo_url: string | null;
  activity_score: number;
  award_score: number;
  award_votes: number;
}

interface TvAnnouncement {
  id: string;
  title: string;
  body: string;
  type: string;
  is_pinned: boolean;
  date: string | null;
}

interface TvRoomUpdate {
  id: string;
  room_name: string;
  purpose: string;
  date: string | null;
  slot: string;
}

interface TvCustomSlide {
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

interface TvTickerMessage {
  id: string;
  text: string;
  is_active: boolean;
}

interface TvConfig {
  tv_title: string;
  rotation_seconds: number;
  show_club_events: boolean;
  show_admin_notices: boolean;
  show_mobile_app_slide: boolean;
  show_top_clubs_sidebar: boolean;
  show_app_qr_sidebar: boolean;
  show_ticker: boolean;
  pinned_slide_key: string | null;
  custom_slides: TvCustomSlide[];
  custom_ticker_messages: TvTickerMessage[];
}

interface TvData {
  events: TvEvent[];
  top_clubs: TvClub[];
  awards_top: TvClub[];
  total_votes: number;
  announcements?: TvAnnouncement[];
  room_updates?: TvRoomUpdate[];
  tv_config?: TvConfig;
}

type TvSlide =
  | { kind: 'custom'; key: string; slide: TvCustomSlide }
  | { kind: 'event'; key: string; event: TvEvent }
  | { kind: 'admin_notices'; key: string }
  | { kind: 'mobile_app'; key: string };

const SLIDE_DURATION_SEC = 15;
const APK_DOWNLOAD_URL =
  (import.meta.env.VITE_ANDROID_APK_URL as string | undefined) ||
  'https://github.com/radouane99/ENCG-ERP/releases/download/mobile-latest/ENCG-Fes-ERP.apk';

/**
 * Subtle geometric Fassi Zellige tile pattern as inline SVG data URI
 * matching the official ENCG Fès ERP royal heritage background.
 */
const ZELLIGE_BG_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Cg fill='none' stroke='%23DFA642' stroke-opacity='0.09' stroke-width='1'%3E%3Cpath d='M48 4 L60 36 L92 48 L60 60 L48 92 L36 60 L4 48 L36 36 Z'/%3E%3Crect x='24' y='24' width='48' height='48' transform='rotate(45 48 48)'/%3E%3Ccircle cx='48' cy='48' r='10'/%3E%3C/g%3E%3C/svg%3E\")";

export const PublicCampusTvDisplayPage: React.FC = () => {
  const [data, setData] = useState<TvData | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const fetchTv = () => {
      api
        .get('/public/campus-tv')
        .then((res: { data?: { data?: TvData } }) => setData(res.data?.data ?? null))
        .catch(() => {});
    };
    fetchTv();
    const refreshId = window.setInterval(fetchTv, 60_000);
    const clockId = window.setInterval(() => setClock(new Date()), 1000);
    return () => {
      window.clearInterval(refreshId);
      window.clearInterval(clockId);
    };
  }, []);

  const tvConfig = data?.tv_config;
  const rotationSec = Math.max(5, Math.min(60, Number(tvConfig?.rotation_seconds ?? SLIDE_DURATION_SEC)));
  const pinnedKey = tvConfig?.pinned_slide_key || null;

  const slides: TvSlide[] = useMemo(() => {
    const cfg = data?.tv_config;
    const list: TvSlide[] = [];
    for (const cs of cfg?.custom_slides || []) {
      if (cs.is_active) {
        list.push({ kind: 'custom', key: `custom-${cs.id}`, slide: cs });
      }
    }
    if (cfg?.show_club_events !== false) {
      for (const ev of data?.events || []) {
        list.push({ kind: 'event', key: `ev-${ev.id}`, event: ev });
      }
    }
    if (cfg?.show_admin_notices !== false) {
      list.push({ kind: 'admin_notices', key: 'admin-notices' });
    }
    if (cfg?.show_mobile_app_slide !== false) {
      list.push({ kind: 'mobile_app', key: 'mobile-app' });
    }
    if (list.length === 0) {
      list.push({ kind: 'mobile_app', key: 'mobile-app' });
    }
    return list;
  }, [data?.events, data?.tv_config]);

  const pinnedIndex = pinnedKey ? slides.findIndex((s) => s.key === pinnedKey) : -1;
  const safeSlideIdx = pinnedIndex >= 0 ? pinnedIndex : slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides[safeSlideIdx];
  const isPinnedMode = pinnedIndex >= 0;

  const goNext = useCallback(() => {
    setSlideIdx((i) => (slides.length > 0 ? (i + 1) % slides.length : 0));
    setSecondsElapsed(0);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setSlideIdx((i) => (slides.length > 0 ? (i - 1 + slides.length) % slides.length : 0));
    setSecondsElapsed(0);
  }, [slides.length]);

  useEffect(() => {
    if (paused || isPinnedMode || slides.length <= 1) return;
    const tickId = window.setInterval(() => {
      setSecondsElapsed((prev) => {
        if (prev + 1 >= rotationSec) {
          setSlideIdx((i) => (i + 1) % slides.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(tickId);
  }, [paused, isPinnedMode, slides.length, rotationSec]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen restrictions
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') void toggleFullscreen();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [goNext, goPrev, toggleFullscreen]);

  const portalMobileUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#application-mobile`
      : 'https://erp.irsale.fr/#application-mobile';
  const clubsUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/clubs-encg`
      : 'https://erp.irsale.fr/clubs-encg';

  const announcements = data?.announcements || [];
  const roomUpdates = data?.room_updates || [];

  const tickerItems = useMemo(() => {
    const items: string[] = [];
    for (const tm of data?.tv_config?.custom_ticker_messages || []) {
      if (tm.is_active && tm.text.trim()) {
        items.push(tm.text.trim());
      }
    }
    for (const ann of data?.announcements || []) {
      items.push(`AVIS OFFICIEL : ${ann.title}`);
    }
    for (const rb of data?.room_updates || []) {
      items.push(`${rb.room_name} (${rb.date || ''} ${rb.slot}) · ${rb.purpose}`);
    }
    for (const ev of data?.events || []) {
      items.push(
        `CLUB ${ev.club_name} : ${ev.title} — ${ev.event_date} à ${ev.start_time} (${ev.location})`
      );
    }
    if (items.length === 0) {
      items.push(
        'Bienvenue à l’ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA)',
        'Scannez le QR Code pour installer l’Application Mobile Officielle ENCG Fès (Android & iPhone)',
        'Affichage dynamique en temps réel · Vie Associative, Amphis & Avis Administratifs'
      );
    }
    return items;
  }, [data?.tv_config?.custom_ticker_messages, data?.announcements, data?.room_updates, data?.events]);

  const progressPct = isPinnedMode ? 100 : Math.min(100, Math.round((secondsElapsed / rotationSec) * 100));
  const showSidebar = tvConfig?.show_top_clubs_sidebar !== false || tvConfig?.show_app_qr_sidebar !== false;

  return (
    <div
      className="relative min-h-screen bg-[#07152B] text-white flex flex-col overflow-hidden select-none"
      style={{ backgroundImage: ZELLIGE_BG_SVG, backgroundSize: '96px 96px' }}
    >
      {/* Ambient Royal Gold & Navy Depth Glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 18%, rgba(223,166,66,0.12), transparent 42%), radial-gradient(circle at 88% 82%, rgba(42,123,118,0.14), transparent 45%)',
        }}
      />

      {/* Authentic Fassi Zellige Top Mosaic Frieze */}
      <div className="relative z-20">
        <ZelligeFrieze height={8} />
      </div>

      {/* Institutional Broadcast Header */}
      <header className="relative z-20 px-6 lg:px-8 py-3.5 bg-[#0B1F3F]/95 backdrop-blur-md border-b border-[#DFA642]/25 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-4">
          <div className="h-12 rounded-xl bg-white px-3 py-1.5 flex items-center shadow-md ring-2 ring-[#DFA642]/40">
            <img
              src="/logo-encg.png"
              alt="ENCG Fès — USMBA"
              className="h-full w-auto object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                EN DIRECT · CAMPUS TV
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DFA642] hidden sm:inline-flex">
                <KhatamStar className="w-3.5 h-3.5" />
                المدرسة الوطنية للتجارة والتسيير بفاس
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight mt-0.5 text-white">
              {tvConfig?.tv_title || 'Portail d’Affichage Officiel — Hall & Amphithéâtres ENCG Fès'}
            </h1>
          </div>
        </div>

        {/* TV Controls + Royal Gold Live Clock */}
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-1 rounded-xl border border-[#DFA642]/25 bg-[#07152B]/80 p-1">
            <button
              type="button"
              onClick={goPrev}
              title="Diapositive précédente (←)"
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              title={paused ? 'Reprendre la rotation (Espace)' : 'Mettre en pause (Espace)'}
              className="p-2 rounded-lg text-[#DFA642] hover:bg-white/10 cursor-pointer transition-colors"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={goNext}
              title="Diapositive suivante (→)"
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="h-4 w-px bg-white/15 mx-0.5" />
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title="Mode Plein Écran TV (F)"
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="rounded-xl border border-[#DFA642]/30 bg-[#07152B]/80 px-4 py-2 text-right shadow-inner">
            <div className="text-2xl sm:text-3xl font-mono font-black text-[#DFA642] leading-none tracking-tight">
              {clock.toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </div>
            <div className="text-[11px] font-semibold text-slate-300 capitalize mt-1">
              {clock.toLocaleDateString('fr-FR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Smooth 15-Second Rotation Progress Bar */}
      <div className="relative z-20 h-1 w-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-[#DFA642] via-amber-300 to-emerald-400 transition-all duration-1000 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Live Urgent Campus Broadcast Banner (when activated by Admin) */}
      <div className="relative z-20">
        <SystemBroadcastBanner tvMode />
      </div>

      {/* Main 16:9 Executive Broadcast Grid */}
      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 lg:p-6 min-h-0">
        {/* Left 8 cols (or 12 cols when sidebar hidden): Framed Zellige Main Stage */}
        <section
          className={`relative ${showSidebar ? 'lg:col-span-8' : 'lg:col-span-12'} bg-gradient-to-br from-[#0F2952]/95 via-[#0B1F3F]/95 to-[#081730]/95 backdrop-blur-md rounded-3xl border border-[#DFA642]/30 p-6 lg:p-8 flex flex-col justify-between shadow-2xl overflow-hidden`}
        >
          <ZelligeCornerWatermark side="end" inverted />

          {/* Slide Category Badge & Pagination Dots */}
          <div className="relative z-10 flex items-center justify-between gap-3 pb-4 border-b border-white/10">
            {activeSlide?.kind === 'custom' && (
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#DFA642]/20 border border-[#DFA642]/45 text-[#DFA642] text-xs font-extrabold uppercase tracking-wider">
                <KhatamStar className="w-3.5 h-3.5" /> {activeSlide.slide.badge || 'ANNONCE ENCG FÈS'}
              </span>
            )}
            {activeSlide?.kind === 'event' && (
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" /> Événement Officiel &amp; Affiche Validée
              </span>
            )}
            {activeSlide?.kind === 'admin_notices' && (
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-extrabold uppercase tracking-wider">
                <AlertTriangle className="w-3.5 h-3.5" /> Avis Administration &amp; Occupation Salles
              </span>
            )}
            {activeSlide?.kind === 'mobile_app' && (
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/40 text-[#DFA642] text-xs font-extrabold uppercase tracking-wider">
                <Smartphone className="w-3.5 h-3.5" /> Application Mobile Officielle ENCG Fès
              </span>
            )}

            <div className="flex items-center gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setSlideIdx(i);
                    setSecondsElapsed(0);
                  }}
                  aria-label={`Diapositive ${i + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    i === safeSlideIdx ? 'w-9 bg-[#DFA642]' : 'w-2 bg-white/25 hover:bg-white/45'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* SLIDE 0: Custom Admin / Communication Slide */}
          {activeSlide?.kind === 'custom' && (
            <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center my-5 flex-1">
              <div className={activeSlide.slide.image_url || activeSlide.slide.qr_url ? 'md:col-span-7 space-y-4' : 'md:col-span-12 space-y-4'}>
                {activeSlide.slide.subtitle && (
                  <div className="text-xs font-black uppercase tracking-wider text-[#DFA642]">
                    {activeSlide.slide.subtitle}
                  </div>
                )}
                <h2 className="text-3xl sm:text-4xl font-black leading-tight text-white">
                  {activeSlide.slide.title}
                </h2>
                {activeSlide.slide.body && (
                  <p className="text-base sm:text-lg text-slate-200 leading-relaxed whitespace-pre-line">
                    {activeSlide.slide.body}
                  </p>
                )}
              </div>

              {(activeSlide.slide.image_url || activeSlide.slide.qr_url) && (
                <div className="md:col-span-5 flex flex-col items-center justify-center gap-3">
                  {activeSlide.slide.image_url ? (
                    <div className="relative">
                      <img
                        src={activeSlide.slide.image_url}
                        alt={activeSlide.slide.title}
                        className="max-h-80 rounded-2xl shadow-2xl border-2 border-[#DFA642]/50 object-contain bg-black/25"
                      />
                      {activeSlide.slide.qr_url && (
                        <div className="absolute -bottom-3 -end-3 bg-white p-2 rounded-xl shadow-xl border-2 border-[#DFA642]">
                          <QRCodeSVG value={activeSlide.slide.qr_url} size={74} level="M" fgColor="#0B1F3F" />
                        </div>
                      )}
                    </div>
                  ) : activeSlide.slide.qr_url ? (
                    <div className="bg-white p-4 rounded-2xl shadow-2xl border-4 border-[#DFA642]/60">
                      <QRCodeSVG value={activeSlide.slide.qr_url} size={196} level="M" fgColor="#0B1F3F" />
                    </div>
                  ) : null}
                  {activeSlide.slide.qr_url && (
                    <div className="text-xs font-bold text-[#DFA642] text-center mt-2">
                      {activeSlide.slide.qr_label || 'Scannez pour en savoir plus'}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* SLIDE A: Validated Club Event & Poster */}
          {activeSlide?.kind === 'event' && (
            <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center my-5 flex-1">
              <div className="md:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#DFA642]/15 border border-[#DFA642]/35 px-3.5 py-1.5 text-xs font-black uppercase tracking-wider text-[#DFA642]">
                  <KhatamStar className="w-3.5 h-3.5" />
                  <span>{activeSlide.event.club_name}</span>
                </div>

                <h2 className="text-3xl sm:text-4xl font-black leading-tight text-white">
                  {activeSlide.event.title}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <Calendar className="w-5 h-5 text-[#DFA642] shrink-0" />
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        Date &amp; Horaire
                      </div>
                      <div className="text-sm font-extrabold text-white">
                        {activeSlide.event.event_date} · {activeSlide.event.start_time}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                    <MapPin className="w-5 h-5 text-[#DFA642] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        Lieu / Amphi
                      </div>
                      <div className="text-sm font-extrabold text-white truncate">
                        {activeSlide.event.location}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm text-emerald-300 font-semibold">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{activeSlide.event.participants_count} participant(s) déjà inscrit(s)</span>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col items-center justify-center gap-3">
                {activeSlide.event.poster_url ? (
                  <div className="relative">
                    <img
                      src={activeSlide.event.poster_url}
                      alt={activeSlide.event.title}
                      className="max-h-80 rounded-2xl shadow-2xl border-2 border-[#DFA642]/50 object-contain bg-black/30"
                    />
                    <div className="absolute -bottom-3 -end-3 bg-white p-2 rounded-xl shadow-xl border-2 border-[#DFA642]">
                      <QRCodeSVG
                        value={activeSlide.event.checkin_url || clubsUrl}
                        size={72}
                        level="M"
                        fgColor="#0B1F3F"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="bg-white p-4 rounded-2xl shadow-2xl border-4 border-[#DFA642]/60">
                    <QRCodeSVG
                      value={activeSlide.event.checkin_url || clubsUrl}
                      size={192}
                      level="M"
                      fgColor="#0B1F3F"
                    />
                  </div>
                )}
                <div className="text-xs font-bold text-[#DFA642] text-center mt-2">
                  Scannez pour pointer votre présence &amp; obtenir votre Attestation PDF
                </div>
              </div>
            </div>
          )}

          {/* SLIDE B: Urgent Administration Notices & Room Changes */}
          {activeSlide?.kind === 'admin_notices' && (
            <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-5 my-5 flex-1">
              <div className="rounded-2xl border border-[#DFA642]/20 bg-[#07152B]/65 p-5 flex flex-col gap-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-[#DFA642] flex items-center gap-2 pb-2 border-b border-white/10">
                  <BellRing className="w-4 h-4" /> Avis Officiels de l’Administration
                </h2>
                {announcements.length > 0 ? (
                  <div className="space-y-2.5 overflow-hidden">
                    {announcements.slice(0, 4).map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl border border-white/10 bg-[#0E2647]/90 p-3.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-sm text-white line-clamp-1">
                            {ann.is_pinned ? '📌 ' : ''}
                            {ann.title}
                          </span>
                          {ann.date && (
                            <span className="text-[10px] font-mono text-[#DFA642] shrink-0">
                              {ann.date}
                            </span>
                          )}
                        </div>
                        {ann.body && (
                          <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                            {ann.body}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-300 text-sm p-4">
                    <BellRing className="w-8 h-8 text-[#DFA642]/70 mb-2" />
                    <p className="font-semibold">Aucun avis urgent en cours.</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Les cours, TD/TP et examens suivent le planning officiel publié.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-emerald-400/20 bg-[#07152B]/65 p-5 flex flex-col gap-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-2 pb-2 border-b border-white/10">
                  <Building2 className="w-4 h-4" /> Occupation Amphis &amp; Salles
                </h2>
                {roomUpdates.length > 0 ? (
                  <div className="space-y-2.5 overflow-hidden">
                    {roomUpdates.slice(0, 5).map((rb) => (
                      <div
                        key={rb.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-950/35 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm text-white truncate">
                            {rb.room_name}
                          </div>
                          <div className="text-xs text-slate-300 truncate">{rb.purpose}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold text-[#DFA642]">{rb.date}</div>
                          <div className="text-[11px] font-mono text-emerald-300 flex items-center justify-end gap-1">
                            <Clock className="w-3 h-3" /> {rb.slot}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-300 text-sm p-4">
                    <Building2 className="w-8 h-8 text-emerald-400/70 mb-2" />
                    <p className="font-semibold">Emploi du temps standard actif.</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Consultez votre groupe (G1.1 / G1.2) sur l’application mobile ENCG Fès.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SLIDE C: Giant Mobile App Download Promo */}
          {activeSlide?.kind === 'mobile_app' && (
            <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center my-5 flex-1">
              <div className="md:col-span-7 space-y-5">
                <h2 className="text-3xl sm:text-4xl font-black leading-tight text-white">
                  Téléchargez l’Application Mobile{' '}
                  <span className="text-[#DFA642]">ENCG Fès</span>
                </h2>
                <p className="text-base text-slate-200 leading-relaxed">
                  Étudiants, Enseignants, Clubs &amp; Administration : accédez à tout votre campus
                  en 1 clic sur Android (.APK) et iPhone.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-[#DFA642]/20 bg-white/5 p-3.5 text-xs space-y-1.5">
                    <WifiOff className="w-5 h-5 text-[#DFA642]" />
                    <div className="font-bold text-white">100% Hors-Ligne</div>
                    <div className="text-slate-300">Emploi du temps &amp; Carte QR en amphi</div>
                  </div>
                  <div className="rounded-2xl border border-[#DFA642]/20 bg-white/5 p-3.5 text-xs space-y-1.5">
                    <BellRing className="w-5 h-5 text-[#DFA642]" />
                    <div className="font-bold text-white">Alertes Push</div>
                    <div className="text-slate-300">Notes, salles &amp; validations en direct</div>
                  </div>
                  <div className="rounded-2xl border border-[#DFA642]/20 bg-white/5 p-3.5 text-xs space-y-1.5">
                    <QrCode className="w-5 h-5 text-[#DFA642]" />
                    <div className="font-bold text-white">Scanner QR</div>
                    <div className="text-slate-300">Présence, badges &amp; certificats</div>
                  </div>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col items-center justify-center">
                <div className="rounded-3xl bg-white p-5 text-center text-[#0B1F3F] shadow-2xl border-4 border-[#DFA642]">
                  <QRCodeSVG
                    value={APK_DOWNLOAD_URL}
                    size={216}
                    level="M"
                    fgColor="#0B1F3F"
                    bgColor="#FFFFFF"
                  />
                  <div className="mt-3 text-sm font-black uppercase tracking-wide text-[#0B1F3F]">
                    Scanner pour Android (.APK)
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600">
                    Téléchargement direct officiel ENCG Fès
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage Footer */}
          <div className="relative z-10 text-xs text-slate-300/80 flex items-center justify-between border-t border-white/10 pt-3">
            <span className="inline-flex items-center gap-2 font-semibold">
              <KhatamStar className="w-3.5 h-3.5 text-[#DFA642]" />
              ENCG Fès · Service Communication, Scolarité &amp; Vie Associative
            </span>
            <span className="font-mono text-[11px] text-[#DFA642]">
              {isPinnedMode
                ? '📌 ÉCRAN FIXE'
                : paused
                  ? '⏸ PAUSE'
                  : `AUTO · ${Math.max(0, rotationSec - secondsElapsed)}s`}{' '}
              · {safeSlideIdx + 1}/{slides.length}
            </span>
          </div>
        </section>

        {/* Right 4 cols: Top 3 Clubs + Persistent Royal Gold App QR */}
        {showSidebar && (
          <aside className="lg:col-span-4 flex flex-col gap-5">
            {tvConfig?.show_top_clubs_sidebar !== false && (
              <div className="bg-[#0B1F3F]/95 backdrop-blur-md rounded-3xl border border-[#DFA642]/25 p-5 space-y-3.5 flex-1 shadow-xl">
                <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#DFA642] flex items-center gap-2">
                    <Trophy className="w-4 h-4" /> Classement Clubs Actifs
                  </h3>
                  <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full">
                    {data?.total_votes ?? 0} votes
                  </span>
                </div>
                <div className="space-y-2.5">
                  {(data?.top_clubs || []).map((c, idx) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between bg-white/[0.06] rounded-2xl px-4 py-3 border border-white/10"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 shadow ${
                            idx === 0
                              ? 'bg-[#DFA642] text-[#0B1F3F]'
                              : idx === 1
                                ? 'bg-slate-200 text-slate-900'
                                : 'bg-amber-800 text-white'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate text-white">{c.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">{c.category}</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-extrabold text-[#DFA642] text-sm">
                          {c.activity_score} pts
                        </div>
                        <div className="text-[10px] text-emerald-300">{c.award_votes || 0} votes</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tvConfig?.show_app_qr_sidebar !== false && (
              <div className="relative overflow-hidden bg-gradient-to-br from-[#DFA642] via-amber-400 to-[#C88A1B] text-[#0B1F3F] rounded-3xl p-5 flex items-center gap-4 shadow-2xl border border-amber-200/50">
                <div className="bg-white p-2.5 rounded-2xl shrink-0 shadow-lg">
                  <QRCodeSVG
                    value={portalMobileUrl}
                    size={104}
                    level="M"
                    fgColor="#0B1F3F"
                    bgColor="#FFFFFF"
                  />
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-[#0B1F3F]/15 px-2.5 py-0.5 rounded-full">
                    <Smartphone className="w-3 h-3" /> Android &amp; iPhone
                  </div>
                  <div className="text-base font-black leading-tight mt-1.5">
                    Télécharger l’App ENCG Fès
                  </div>
                  <div className="text-xs font-bold opacity-85 mt-1 leading-snug">
                    Emploi du temps, Carte QR, Notes &amp; Clubs dans votre poche
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </main>

      {/* Bottom Live News Ticker + Zellige Crown */}
      {tvConfig?.show_ticker !== false ? (
        <footer className="relative z-20 bg-[#0B1F3F]/95 border-t border-[#DFA642]/30">
          <div className="py-2.5 px-4 flex items-center gap-4 overflow-hidden">
            <span className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#DFA642] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#0B1F3F] shadow">
              <KhatamStar className="w-3 h-3" /> FLASH ENCG
            </span>
            <div className="flex-1 overflow-hidden whitespace-nowrap">
              <div className="inline-flex items-center gap-12 animate-[marquee_38s_linear_infinite] text-sm font-semibold text-slate-100">
                {[...tickerItems, ...tickerItems].map((item, idx) => (
                  <span key={idx} className="inline-flex items-center gap-3">
                    <span>{item}</span>
                    <span className="text-[#DFA642]">✦</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          <ZelligeFrieze height={5} />
        </footer>
      ) : (
        <div className="relative z-20">
          <ZelligeFrieze height={5} />
        </div>
      )}

      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
};

export default PublicCampusTvDisplayPage;
