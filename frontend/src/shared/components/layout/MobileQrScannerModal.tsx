import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Camera, QrCode, ScanLine, Search, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';

interface MobileQrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => {
      detect: (source: HTMLVideoElement | ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
    };
  }
}

/**
 * 1-Click Campus QR Scanner Modal for ENCG Fès Mobile & Desktop.
 * Supports:
 * - Student & Staff Pro Cards (/verify/...)
 * - Club Event Check-in QR & Club Certificates (/verifier-certificat/...)
 * - Room Authorizations & Official Attestations (/verify/...)
 * Uses native BarcodeDetector with rear camera + manual code fallback.
 */
export default function MobileQrScannerModal({ isOpen, onClose }: MobileQrScannerModalProps) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorSupported, setDetectorSupported] = useState(true);
  const [manualCode, setManualCode] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const handleDecodedValue = useCallback((raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;

    stopCamera();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(25);
    }

    // 1. Full URL pointing to our own portal
    try {
      const url = new URL(cleaned);
      const pathAndQuery = `${url.pathname}${url.search}${url.hash}`;
      if (
        url.pathname.startsWith('/verify') ||
        url.pathname.startsWith('/verifier-certificat') ||
        url.pathname.startsWith('/clubs/') ||
        url.pathname.startsWith('/student/') ||
        url.pathname.startsWith('/professor/') ||
        url.pathname.startsWith('/admin/')
      ) {
        toast.success('QR Code ENCG détecté — ouverture en cours…');
        onClose();
        navigate(pathAndQuery);
        return;
      }
    } catch {
      // Not a full URL; treat as a raw campus token/reference below
    }

    // 2. Club certificate reference (e.g. ENCG-CLUB-... or CERT-...)
    if (/^(ENCG-CLUB|CLUB-CERT|CERT-CLUB)/i.test(cleaned)) {
      toast.success('Certificat de club détecté — vérification…');
      onClose();
      navigate(`/verifier-certificat/${encodeURIComponent(cleaned)}`);
      return;
    }

    // 3. Generic ENCG verification token (Student Card, Staff Pro Card, Room Auth, Attestation)
    toast.success('Code détecté — vérification officielle…');
    onClose();
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  }, [navigate, onClose, stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCameraError(null);

    const startScanner = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Caméra indisponible sur cet appareil. Utilisez la saisie manuelle ci-dessous.');
        return;
      }

      const hasDetector = typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function';
      setDetectorSupported(hasDetector);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        if (hasDetector && window.BarcodeDetector) {
          const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          const scanFrame = async () => {
            if (cancelled || !videoRef.current) return;
            try {
              if (videoRef.current.readyState >= 2) {
                const codes = await detector.detect(videoRef.current);
                if (codes.length > 0 && codes[0].rawValue) {
                  handleDecodedValue(codes[0].rawValue);
                  return;
                }
              }
            } catch {
              // Ignore transient frame decode errors
            }
            rafRef.current = requestAnimationFrame(() => {
              void scanFrame();
            });
          };
          rafRef.current = requestAnimationFrame(() => {
            void scanFrame();
          });
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            'Accès caméra refusé ou indisponible. Autorisez la caméra ou saisissez le code ci-dessous.'
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, handleDecodedValue, stopCamera]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) {
      toast.error('Veuillez saisir un code ou coller un lien QR.');
      return;
    }
    handleDecodedValue(manualCode);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Scanner QR Campus ENCG Fès"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#0c2340] px-4 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/20 text-amber-300">
              <ScanLine className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold leading-tight">Scanner QR Campus</h2>
              <p className="text-[11px] text-slate-300">
                Cartes Étudiant/Pro · Présence · Autorisations · Certificats
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Fermer le scanner"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Camera Viewport */}
        <div className="p-4 space-y-4">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-950 border border-border">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
            />

            {cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 rounded-2xl border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(12,35,64,0.45)]">
                  <div className="h-0.5 w-full bg-amber-400/90 animate-pulse mt-20" />
                </div>
              </div>
            )}

            {!cameraActive && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300 text-xs">
                <Camera className="h-7 w-7 animate-pulse text-amber-300" />
                <span>Activation de la caméra…</span>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-5 text-center text-xs text-slate-200 bg-slate-900/95">
                <QrCode className="h-8 w-8 text-amber-400" />
                <p>{cameraError}</p>
              </div>
            )}
          </div>

          {!detectorSupported && cameraActive && (
            <p className="rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200">
              Détection QR automatique limitée sur ce navigateur : utilisez la caméra native de votre téléphone ou saisissez le code ci-dessous.
            </p>
          )}

          {/* Manual Verification Fallback */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label
              htmlFor="campus-qr-manual-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              <span>Ou saisir un code / identifiant officiel :</span>
            </label>
            <div className="flex gap-2">
              <input
                id="campus-qr-manual-input"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Ex. DOC-ENCG-2026-..., CERT-..., URL QR"
                className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c2340] px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-[#13325b] transition-colors cursor-pointer shrink-0"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Vérifier</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
}
