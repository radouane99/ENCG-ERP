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
import { ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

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

interface TvData {
  events: TvEvent[];
  top_clubs: TvClub[];
  awards_top: TvClub[];
  total_votes: number;
  announcements?: TvAnnouncement[];
  room_updates?: TvRoomUpdate[];
}

type TvSlide =
  | { kind: 'event'; key: string; event: TvEvent }
  | { kind: 'admin_notices'; key: string }
  | { kind: 'mobile_app'; key: string };

const SLIDE_DURATION_SEC = 15;
const APK_DOWNLOAD_URL =
  (import.meta.env.VITE_ANDROID_APK_URL as string | undefined) ||
  'https://github.com/radouane99/ENCG-ERP/releases/download/mobile-latest/ENCG-Fes-ERP.apk';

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

  const slides: TvSlide[] = useMemo(() => {
    const list: TvSlide[] = [];
    for (const ev of data?.events || []) {
      list.push({ kind: 'event', key: `ev-${ev.id}`, event: ev });
    }
    list.push({ kind: 'admin_notices', key: 'admin-notices' });
    list.push({ kind: 'mobile_app', key: 'mobile-app' });
    return list;
  }, [data?.events]);

  const safeSlideIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides[safeSlideIdx];

  const goNext = useCallback(() => {
    setSlideIdx((i) => (slides.length > 0 ? (i + 1) % slides.length : 0));
    setSecondsElapsed(0);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setSlideIdx((i) => (slides.length > 0 ? (i - 1 + slides.length) % slides.length : 0));
    setSecondsElapsed(0);
  }, [slides.length]);

  // 15-second auto-rotation with 1-second progress tick
  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const tickId = window.setInterval(() => {
      setSecondsElapsed((prev) => {
        if (prev + 1 >= SLIDE_DURATION_SEC) {
          setSlideIdx((i) => (i + 1) % slides.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(tickId);
  }, [paused, slides.length]);

  // Fullscreen keyboard shortcut (F) and state listener
  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen API errors on restricted browsers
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
    typeof window !== 'undefined' ? `${window.location.origin}/#application-mobile` : 'https://erp.irsale.fr/#application-mobile';
  const clubsUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/clubs-encg` : 'https://erp.irsale.fr/clubs-encg';

  const announcements = data?.announcements || [];
  const roomUpdates = data?.room_updates || [];

  const tickerItems = useMemo(() => {
    const items: string[] = [];
    for (const ann of data?.announcements || []) {
      items.push(`📢 AVIS : ${ann.title}`);
    }
    for (const rb of data?.room_updates || []) {
      items.push(`🏛️ ${rb.room_name} (${rb.date || ''} ${rb.slot}) : ${rb.purpose}`);
    }
    for (const ev of data?.events || []) {
      items.push(`✨ CLUB ${ev.club_name} : ${ev.title} — ${ev.event_date} à ${ev.start_time} (${ev.location})`);
    }
    if (items.length === 0) {
      items.push(
        '🎓 Bienvenue à l’ENCG Fès — Université Sidi Mohamed Ben Abdellah',
        '📱 Scannez le QR Code à droite pour télécharger l’Application Mobile ENCG Fès (Android & iPhone)',
        '🏛️ Affichage officiel en direct · Vie Associative, Salles & Avis Administratifs'
      );
    }
    return items;
  }, [data?.announcements, data?.room_updates, data?.events]);

  const progressPct = Math.min(100, Math.round((secondsElapsed / SLIDE_DURATION_SEC) * 100));

  return (
    <div className="min-h-screen bg-[#061224] text-white flex flex-col overflow-hidden select-none">
      {/* Authentic Fassi Zellige Top Ribbon */}
      <ZelligeFrieze height={6} />

      {/* Broadcast Header */}
      <header className="px-6 lg:px-8 py-3.5 bg-[#0b1f3b] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-11 rounded-xl bg-white px-2.5 py-1.5 flex items-center shadow">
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
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                EN DIRECT · HALL &amp; COULOIRS
              </span>
              <span className="text-xs font-bold text-amber-300/90 hidden sm:inline">
                المدرسة الوطنية للتجارة والتسيير بفاس
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight mt-0.5">
              ENCG Fès · Affichage Dynamique Campus TV
            </h1>
          </div>
        </div>

        {/* Controls + Live Clock */}
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 p-1">
            <button
              type="button"
              onClick={goPrev}
              title="Diapositive précédente (←)"
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              title={paused ? 'Reprendre la rotation (Espace)' : 'Mettre en pause (Espace)'}
              className="p-1.5 rounded-lg text-amber-300 hover:bg-white/10 cursor-pointer"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={goNext}
              title="Diapositive suivante (→)"
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title="Mode Plein Écran TV (F)"
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="text-right">
            <div className="text-2xl sm:text-3xl font-mono font-black text-amber-300 leading-none">
              {clock.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="text-xs text-slate-300 capitalize mt-1">
              {clock.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
          </div>
        </div>
      </header>

      {/* Smooth 15-Second Slide Progress Bar */}
      <div className="h-1 w-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 transition-all duration-1000 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main 16:9 Broadcast Stage */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 lg:p-6 min-h-0">
        {/* Left 8 cols: Dynamic Rotating Stage */}
        <section className="lg:col-span-8 bg-gradient-to-br from-[#0e2647] to-[#0a1b33] rounded-3xl border border-white/10 p-6 lg:p-8 flex flex-col justify-between shadow-2xl overflow-hidden">
          {/* Slide Top Bar & Dots */}
          <div className="flex items-center justify-between gap-3">
            {activeSlide?.kind === 'event' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold uppercase tracking-wide">
                <Sparkles className="w-3.5 h-3.5" /> Événement Officiel &amp; Affiche Validée
              </span>
            )}
            {activeSlide?.kind === 'admin_notices' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-extrabold uppercase tracking-wide">
                <AlertTriangle className="w-3.5 h-3.5" /> Avis Administration &amp; Changements de Salles
              </span>
            )}
            {activeSlide?.kind === 'mobile_app' && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold uppercase tracking-wide">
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
                    i === safeSlideIdx ? 'w-8 bg-amber-400' : 'w-2 bg-white/25 hover:bg-white/40'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* SLIDE A: Validated Club Event & Poster */}
          {activeSlide?.kind === 'event' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center my-5 flex-1">
              <div className="md:col-span-7 space-y-4">
                <div className="inline-block rounded-lg bg-amber-400/15 border border-amber-400/30 px-3 py-1 text-xs font-black uppercase tracking-wider text-amber-300">
                  {activeSlide.event.club_name}
                </div>
                <h2 className="text-3xl sm:text-4xl font-black leading-tight text-white">
                  {activeSlide.event.title}
                </h2>
                <div className="space-y-2.5 text-base sm:text-lg text-slate-100">
                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-amber-400 shrink-0" />
                    <span className="font-semibold">
                      {activeSlide.event.event_date} · {activeSlide.event.start_time}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <MapPin className="w-5 h-5 text-amber-400 shrink-0" />
                    <span className="font-semibold">{activeSlide.event.location}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>{activeSlide.event.participants_count} participant(s) inscrit(s)</span>
                  </div>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col items-center justify-center gap-3">
                {activeSlide.event.poster_url ? (
                  <img
                    src={activeSlide.event.poster_url}
                    alt={activeSlide.event.title}
                    className="max-h-80 rounded-2xl shadow-2xl border-2 border-amber-400/40 object-contain bg-black/20"
                  />
                ) : (
                  <div className="bg-white p-4 rounded-2xl shadow-2xl border-4 border-amber-400/40">
                    <QRCodeSVG
                      value={activeSlide.event.checkin_url || clubsUrl}
                      size={188}
                      level="M"
                      fgColor="#0B1F3F"
                    />
                  </div>
                )}
                <div className="text-xs font-bold text-amber-200 text-center">
                  Scannez pour pointer &amp; recevoir votre Attestation PDF
                </div>
              </div>
            </div>
          )}

          {/* SLIDE B: Urgent Administration Notices & Room Changes */}
          {activeSlide?.kind === 'admin_notices' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 my-5 flex-1">
              {/* Official Announcements */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 flex flex-col gap-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                  <BellRing className="w-4 h-4" /> Avis Officiels de l’Administration
                </h2>
                {announcements.length > 0 ? (
                  <div className="space-y-3 overflow-hidden">
                    {announcements.slice(0, 4).map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl border border-white/10 bg-[#0b1f3b]/80 p-3.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-sm text-white line-clamp-1">
                            {ann.is_pinned ? '📌 ' : ''}
                            {ann.title}
                          </span>
                          {ann.date && (
                            <span className="text-[10px] font-mono text-amber-300 shrink-0">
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
                    <BellRing className="w-8 h-8 text-amber-400/70 mb-2" />
                    <p>Aucun avis urgent en cours.</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Les cours et examens se déroulent selon le planning officiel publié.
                    </p>
                  </div>
                )}
              </div>

              {/* Room / Amphi Bookings & Updates */}
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 flex flex-col gap-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-emerald-300 flex items-center gap-2">
                  <Building2 className="w-4 h-4" /> Occupation Amphis &amp; Salles
                </h2>
                {roomUpdates.length > 0 ? (
                  <div className="space-y-2.5 overflow-hidden">
                    {roomUpdates.slice(0, 5).map((rb) => (
                      <div
                        key={rb.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-950/30 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm text-white truncate">
                            {rb.room_name}
                          </div>
                          <div className="text-xs text-slate-300 truncate">{rb.purpose}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold text-amber-300">{rb.date}</div>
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
                    <p>Emploi du temps standard actif.</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Consultez votre groupe (G1.1 / G1.2) en temps réel sur l’app mobile.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SLIDE C: Giant Mobile App Download Promo */}
          {activeSlide?.kind === 'mobile_app' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center my-5 flex-1">
              <div className="md:col-span-7 space-y-5">
                <h2 className="text-3xl sm:text-4xl font-black leading-tight text-white">
                  Téléchargez l’Application Mobile <span className="text-amber-300">ENCG Fès</span>
                </h2>
                <p className="text-base text-slate-200 leading-relaxed">
                  Étudiants, Enseignants, Clubs &amp; Administration : accédez à tout votre campus en 1 clic sur Android (.APK) et iPhone.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs space-y-1.5">
                    <WifiOff className="w-5 h-5 text-amber-300" />
                    <div className="font-bold text-white">100% Hors-Ligne</div>
                    <div className="text-slate-300">Emploi du temps &amp; Carte QR en amphi</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs space-y-1.5">
                    <BellRing className="w-5 h-5 text-amber-300" />
                    <div className="font-bold text-white">Alertes Push</div>
                    <div className="text-slate-300">Notes, salles &amp; validations en direct</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs space-y-1.5">
                    <QrCode className="w-5 h-5 text-amber-300" />
                    <div className="font-bold text-white">Scanner QR</div>
                    <div className="text-slate-300">Présence, badges &amp; certificats</div>
                  </div>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col items-center justify-center">
                <div className="rounded-3xl bg-white p-5 text-center text-[#0B1F3F] shadow-2xl border-4 border-amber-400">
                  <QRCodeSVG
                    value={APK_DOWNLOAD_URL}
                    size={220}
                    level="M"
                    fgColor="#0B1F3F"
                    bgColor="#FFFFFF"
                  />
                  <div className="mt-3 text-sm font-black uppercase tracking-wide text-[#0B1F3F]">
                    Scanner pour Android (.APK)
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600">
                    Installation directe en 10 secondes
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage Footer */}
          <div className="text-xs text-slate-400 flex items-center justify-between border-t border-white/10 pt-3">
            <span>ENCG Fès · Service Communication, Scolarité &amp; Vie Associative</span>
            <span>
              {paused ? '⏸ En pause' : `Rotation auto (${SLIDE_DURATION_SEC - secondsElapsed}s)`} · Slide{' '}
              {safeSlideIdx + 1} / {slides.length}
            </span>
          </div>
        </section>

        {/* Right 4 cols: Top 3 Clubs + Persistent Giant Mobile App QR */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          {/* Podium Top 3 Clubs */}
          <div className="bg-[#0e2647] rounded-3xl border border-white/10 p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <Trophy className="w-4 h-4" /> Top 3 Clubs Actifs
              </h3>
              <span className="text-[11px] text-slate-400">{data?.total_votes ?? 0} votes Awards</span>
            </div>
            <div className="space-y-2.5">
              {(data?.top_clubs || []).map((c, idx) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between bg-white/5 rounded-2xl px-4 py-3 border border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-[#0c2340]'
                          : idx === 1
                            ? 'bg-slate-200 text-slate-900'
                            : 'bg-amber-700 text-white'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{c.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{c.category}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-amber-300 text-sm">{c.activity_score} pts</div>
                    <div className="text-[10px] text-emerald-300">{c.award_votes || 0} votes</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Always-Visible Giant QR Code: Mobile App Download */}
          <div className="bg-gradient-to-br from-amber-400 to-amber-500 text-[#0c2340] rounded-3xl p-5 flex items-center gap-4 shadow-xl">
            <div className="bg-white p-2.5 rounded-2xl shrink-0 shadow-md">
              <QRCodeSVG
                value={portalMobileUrl}
                size={104}
                level="M"
                fgColor="#0B1F3F"
                bgColor="#FFFFFF"
              />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-[#0c2340]/10 px-2 py-0.5 rounded-full">
                <Smartphone className="w-3 h-3" /> Android &amp; iPhone
              </div>
              <div className="text-base font-black leading-tight mt-1">
                Télécharger l’App ENCG Fès
              </div>
              <div className="text-xs font-bold opacity-85 mt-1">
                Emploi du temps, Carte QR, Notes &amp; Clubs dans votre poche
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* Bottom Live Scrolling News Ticker */}
      <footer className="bg-[#0b1f3b] border-t border-white/10 py-2.5 px-4 flex items-center gap-4 overflow-hidden">
        <span className="shrink-0 rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#0c2340]">
          FLASH ENCG
        </span>
        <div className="flex-1 overflow-hidden whitespace-nowrap">
          <div className="inline-flex items-center gap-12 animate-[marquee_38s_linear_infinite] text-sm font-semibold text-slate-100">
            {[...tickerItems, ...tickerItems].map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-2">
                <span>{item}</span>
                <span className="text-amber-400">✦</span>
              </span>
            ))}
          </div>
        </div>
      </footer>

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
