import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  IdCard,
  Maximize2,
  RotateCw,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import api from '@/shared/lib/api';
import { useAuthStore } from '@/stores/authStore';
import {
  buildUserCacheKey,
  formatOfflineSyncTime,
  loadOfflineCache,
  saveOfflineCache,
} from '@shared/lib/offlineCache';
import StudentCardCreator from '../components/StudentCardCreator';
import {
  KhatamStar,
  ZelligeCornerWatermark,
  ZelligeFrieze,
} from '@shared/components/layout/FassiZelligeMotifs';
import {
  OfficialEncgCardRecto,
  OfficialEncgCardVerso,
} from '../components/OfficialEncgStudentCard';
import { cn } from '@shared/lib/utils';

export default function DigitalCardPage() {
  const { user } = useAuthStore();
  const [flipped, setFlipped] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [showGateModal, setShowGateModal] = useState(false);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  const [offlineSyncAt, setOfflineSyncAt] = useState<string | null>(null);

  const cardCacheKey = buildUserCacheKey('student_card', user?.id);

  const { data: cardData, isLoading, refetch } = useQuery({
    queryKey: ['student-card', user?.id],
    initialData: () => loadOfflineCache<any>(cardCacheKey)?.data ?? undefined,
    queryFn: async () => {
      try {
        const res = await api.get('/v1/mobile/student/card');
        const payload = res.data?.data ?? null;
        if (payload) {
          saveOfflineCache(cardCacheKey, payload);
          setOfflineSyncAt(null);
        }
        return payload;
      } catch {
        const cached = loadOfflineCache<any>(cardCacheKey);
        if (cached?.data) {
          setOfflineSyncAt(cached.cachedAt);
          return cached.data;
        }
        return null;
      }
    },
    refetchInterval: 29000,
  });

  useEffect(() => {
    if (cardData?.totp_remaining_seconds) {
      setSecondsLeft(Number(cardData.totp_remaining_seconds));
    }
  }, [cardData?.totp_remaining_seconds]);

  useEffect(() => {
    if (!cardData) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 30 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cardData]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const rotateY = (px - 0.5) * 18;
    const rotateX = (0.5 - py) * 14;
    setTilt({
      rotateX,
      rotateY,
      glareX: Math.round(px * 100),
      glareY: Math.round(py * 100),
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  };

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!cardData) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto p-4 md:p-6">
        <div>
          <h1 className="text-foreground flex items-center gap-2 erp-page-title">
            <IdCard className="w-6 h-6 text-primary" />
            Carte d’Étudiant Officielle ENCG Fès
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Générez et activez votre carte d’identité académique avec filigrane Zellige Fassi et QR vérifiable.
          </p>
        </div>
        <StudentCardCreator onSuccess={refetch} />
      </div>
    );
  }

  const tokenToUse = cardData.dynamic_totp || cardData.qr_token;
  const verificationUrl = `${window.location.origin}/verify/${encodeURIComponent(tokenToUse)}`;

  const cardProps = {
    cardNumber: cardData.card_number,
    qrUrl: verificationUrl,
    academicYear: cardData.academic_year || '2026-2027',
    photoUrl: cardData.photo_url,
    status: cardData.status,
    expiresAt: cardData.expires_at,
    student: cardData.student,
    directorStamp: cardData.director_stamp,
  };

  // SVG circular TOTP countdown ring
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - secondsLeft / 30);
  const isExpiringSoon = secondsLeft <= 6;

  return (
    <>
      {offlineSyncAt && (
        <div className="max-w-4xl mx-auto mb-3 px-4">
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Carte affichée en mode hors-ligne (synchronisée le {formatOfflineSyncTime(offlineSyncAt)}). Votre QR permanent reste valide au contrôle campus.
            </span>
          </div>
        </div>
      )}
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          body * { visibility: hidden !important; }
          .student-card-print-sheet, .student-card-print-sheet * { visibility: visible !important; }
          .student-card-print-sheet {
            position: fixed !important;
            inset: 0 !important;
            background: white !important;
            z-index: 999999 !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            gap: 10mm !important;
            padding-top: 16mm !important;
          }
        }
      `}</style>

      <div className="space-y-6 max-w-5xl mx-auto p-4 md:p-6 pb-20 no-print">
        {/* Institutional Header Banner */}
        <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0 text-white">
          <ZelligeFrieze height={5} className="relative z-20" />
          <ZelligeCornerWatermark side="end" inverted />
          <div className="relative z-10 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#DFA642]">
                <KhatamStar size={12} className="text-[#DFA642]" />
                <span>ENCG Fès · USMBA · Pass Universitaire 3D</span>
              </p>
              <h1 className="erp-page-title text-white mt-1">Carte d’Étudiant Digitale</h1>
              <p className="text-xs sm:text-sm text-blue-100/85 mt-1">
                Carte académique officielle bilingue avec inclinaison 3D, reflet holographique Zellige et jeton TOTP 30s.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowGateModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-4 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <Maximize2 className="w-4 h-4 text-[#DFA642]" />
                <span>Mode Contrôle / Portique</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#DFA642] hover:bg-[#e5b359] px-4 py-2.5 text-xs font-bold text-[#0B1F3F] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Imprimer / PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Interactive 3D Holographic Showcase */}
        <div className="rounded-2xl border border-border bg-card erp-surface p-6 sm:p-10 flex flex-col items-center gap-7">
          <div className="flex items-center justify-between w-full max-w-[500px] text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{flipped ? 'Face Verso · Suivi 7 Cases AP & DENCG' : 'Face Recto · Identité Officielle & QR'}</span>
            <span className="text-primary">Incliner ou cliquer pour retourner</span>
          </div>

          <div
            className="w-full max-w-[500px] py-2"
            style={{ perspective: '1300px' }}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
          >
            <div
              className="relative w-full aspect-[86/54] cursor-pointer rounded-[14px]"
              onClick={() => setFlipped((f) => !f)}
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${tilt.rotateX}deg) rotateY(${(flipped ? 180 : 0) + tilt.rotateY}deg)`,
                transition: tilt.active
                  ? 'transform 90ms ease-out'
                  : 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
                boxShadow: tilt.active
                  ? `${-tilt.rotateY * 1.4}px ${tilt.rotateX * 1.4 + 22}px 42px -12px rgba(11, 31, 63, 0.42)`
                  : '0 22px 44px -16px rgba(11, 31, 63, 0.32)',
              }}
            >
              {/* Recto Face */}
              <div
                className="absolute inset-0 rounded-[14px] overflow-hidden"
                style={{ backfaceVisibility: 'hidden' }}
              >
                <OfficialEncgCardRecto {...cardProps} size="display" />
                {/* Specular Gold/Zellige Holographic Sheen */}
                <div
                  className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                  style={{
                    opacity: tilt.active ? 0.34 : 0,
                    background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(223, 166, 66, 0.55) 0%, rgba(102, 199, 193, 0.22) 32%, rgba(255, 255, 255, 0) 68%)`,
                    mixBlendMode: 'screen',
                  }}
                />
              </div>

              {/* Verso Face */}
              <div
                className="absolute inset-0 rounded-[14px] overflow-hidden"
                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
              >
                <OfficialEncgCardVerso {...cardProps} size="display" />
                <div
                  className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                  style={{
                    opacity: tilt.active ? 0.3 : 0,
                    background: `radial-gradient(circle at ${100 - tilt.glareX}% ${tilt.glareY}%, rgba(223, 166, 66, 0.5) 0%, rgba(42, 123, 118, 0.2) 34%, rgba(255, 255, 255, 0) 68%)`,
                    mixBlendMode: 'screen',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Interactive Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/50 hover:bg-muted px-4 py-2.5 text-xs font-semibold text-foreground transition-colors cursor-pointer"
            >
              <RotateCw className="h-4 w-4 text-primary" />
              <span>{flipped ? 'Afficher le Recto (Identité & QR)' : 'Retourner au Verso (7 cases AP / DENCG)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGateModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#C88A1B]/35 bg-[#C88A1B]/10 hover:bg-[#C88A1B]/18 px-4 py-2.5 text-xs font-semibold text-[#9A670E] dark:text-[#DFA642] transition-colors cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" />
              <span>Pass QR Plein Écran</span>
            </button>

            <Link
              to={`/verify/${encodeURIComponent(tokenToUse)}`}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/8 hover:bg-primary/15 px-4 py-2.5 text-xs font-semibold text-primary transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Vérification Publique</span>
            </Link>
          </div>

          {/* Live Anti-Fraud Security Ring & Metadata */}
          <div className="w-full max-w-[500px] rounded-xl border border-border bg-muted/35 p-4 flex items-center gap-4">
            <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
              <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  className="text-border"
                  strokeWidth="3.5"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke={isExpiringSoon ? '#C88A1B' : '#2A7B76'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset,stroke] duration-1000 ease-linear"
                />
              </svg>
              <span
                className={cn(
                  'absolute text-[11px] font-bold font-mono tabular-nums',
                  isExpiringSoon ? 'text-[#C88A1B]' : 'text-foreground',
                )}
              >
                {secondsLeft}s
              </span>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F615D] dark:text-[#66C7C1]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Protection Anti-Fraude TOTP (HMAC-SHA256)</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2A7B76]" />
                  Statut : <strong className="text-foreground uppercase">{cardData.status}</strong>
                </span>
                <span>
                  Valable jusqu’au{' '}
                  <strong className="text-foreground">
                    {cardData.expires_at
                      ? new Date(cardData.expires_at).toLocaleDateString('fr-FR')
                      : 'Fin d’année universitaire'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* High-Contrast Fullscreen Gate / Exam Scanner Pass Modal */}
      {showGateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1F3F]/85 backdrop-blur-sm no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Mode Contrôle Portique & Salle d'Examen"
        >
          <div className="w-full max-w-sm rounded-2xl overflow-hidden bg-card border border-border shadow-2xl">
            <ZelligeFrieze height={5} />
            <div className="bg-gradient-to-r from-[#0B1F3F] to-[#133A72] px-5 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#DFA642]">
                  Contrôle Portique & Examens
                </p>
                <h2 className="text-base font-bold leading-tight mt-0.5">
                  {cardData.student?.full_name || 'Étudiant ENCG Fès'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGateModal(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 flex flex-col items-center text-center gap-4">
              <div className="p-4 rounded-2xl bg-white border-2 border-[#133A72]/20 shadow-sm">
                <QRCodeSVG
                  value={verificationUrl}
                  size={210}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0B1F3F"
                />
              </div>

              <div className="space-y-1">
                <p className="text-xs font-mono font-bold text-foreground tabular-nums">
                  {cardData.card_number} · CNE {cardData.student?.cne || '—'}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Jeton dynamique renouvelé dans{' '}
                  <strong className="font-mono text-foreground tabular-nums">{secondsLeft}s</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowGateModal(false)}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-secondary text-primary-foreground text-xs font-bold transition-colors cursor-pointer"
              >
                Fermer le Pass
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print-Only Exact CR80 Recto + Verso Sheet */}
      <div className="student-card-print-sheet hidden print:flex">
        <OfficialEncgCardRecto {...cardProps} size="print" />
        <OfficialEncgCardVerso {...cardProps} size="print" />
      </div>
    </>
  );
}
