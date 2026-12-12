import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  IdCard,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import api from '@/shared/lib/api';
import StudentCardCreator from '../components/StudentCardCreator';
import { ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import {
  OfficialEncgCardRecto,
  OfficialEncgCardVerso,
} from '../components/OfficialEncgStudentCard';

export default function DigitalCardPage() {
  const [flipped, setFlipped] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);

  const { data: cardData, isLoading, refetch } = useQuery({
    queryKey: ['student-card'],
    queryFn: () =>
      api
        .get('/v1/mobile/student/card')
        .then((res) => res.data?.data ?? null)
        .catch(() => null),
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

  return (
    <>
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

      <div className="space-y-6 max-w-4xl mx-auto p-4 md:p-6 pb-20 no-print">
        {/* Institutional Header Banner */}
        <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0 text-white">
          <ZelligeFrieze height={5} className="relative z-20" />
          <ZelligeCornerWatermark side="end" inverted />
          <div className="relative z-10 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#DFA642]">
                ENCG Fès · USMBA · Pass Universitaire
              </p>
              <h1 className="erp-page-title text-white mt-0.5">Carte d’Étudiant Digitale</h1>
              <p className="text-xs sm:text-sm text-blue-100/85 mt-1">
                Carte académique officielle bilingue avec protection anti-fraude dynamique TOTP et vérification publique QR.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#DFA642] hover:bg-[#e5b359] px-4 py-2.5 text-xs font-bold text-[#0B1F3F] transition-colors cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Imprimer / PDF (Recto &amp; Verso)</span>
            </button>
          </div>
        </div>

        {/* Interactive 3D Flip Showcase */}
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 flex flex-col items-center gap-6">
          <div className="w-full max-w-[468px]" style={{ perspective: '1200px' }}>
            <div
              className="relative w-full aspect-[86/54] transition-transform duration-700 cursor-pointer"
              onClick={() => setFlipped((f) => !f)}
              style={{
                transformStyle: 'preserve-3d',
                transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              }}
            >
              <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                <OfficialEncgCardRecto {...cardProps} size="display" />
              </div>
              <div
                className="absolute inset-0"
                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
              >
                <OfficialEncgCardVerso {...cardProps} size="display" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-muted/50 hover:bg-muted px-4 py-2.5 text-xs font-semibold text-foreground transition-colors cursor-pointer"
            >
              <RotateCw className="h-4 w-4 text-primary" />
              <span>{flipped ? 'Afficher le Recto (Identité & QR)' : 'Retourner au Verso (7 cases AP / DENCG)'}</span>
            </button>

            <Link
              to={`/verify/${encodeURIComponent(tokenToUse)}`}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/8 hover:bg-primary/15 px-4 py-2.5 text-xs font-semibold text-primary transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Tester la vérification QR</span>
            </Link>
          </div>

          {/* Live Anti-Fraud Security Bar */}
          <div className="w-full max-w-[468px] rounded-xl border border-border bg-muted/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
                <span>Protection Anti-Fraude TOTP Active</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-foreground tabular-nums">
                Renouvellement : {secondsLeft}s
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-[#2A7B76] transition-[width] duration-1000 linear"
                style={{ width: `${Math.round((secondsLeft / 30) * 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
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

      {/* Print-Only Exact CR80 Recto + Verso Sheet */}
      <div className="student-card-print-sheet hidden print:flex">
        <OfficialEncgCardRecto {...cardProps} size="print" />
        <OfficialEncgCardVerso {...cardProps} size="print" />
      </div>
    </>
  );
}
