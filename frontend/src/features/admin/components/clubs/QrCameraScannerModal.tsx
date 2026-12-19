import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, X, XCircle } from 'lucide-react';

interface Props {
  onScan: (code: string) => Promise<{ ok: boolean; duplicate?: boolean; message: string }>;
  onClose: () => void;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => {
      detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
    };
  }
}

function playBeep(type: 'ok' | 'warn' | 'err') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = type === 'ok' ? 880 : type === 'warn' ? 520 : 280;
    gain.gain.value = 0.12;
    osc.start();
    osc.stop(ctx.currentTime + (type === 'ok' ? 0.14 : 0.28));
  } catch {
    // Audio optional
  }
}

export const QrCameraScannerModal: React.FC<Props> = ({ onScan, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorSupported, setDetectorSupported] = useState(true);
  const [manualCode, setManualCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const handleDetected = async (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    const now = Date.now();
    if (lastScannedRef.current.code === code && now - lastScannedRef.current.at < 3000) {
      return;
    }
    lastScannedRef.current = { code, at: now };
    setBusy(true);
    try {
      const res = await onScan(code);
      if (res.ok && res.duplicate) {
        playBeep('warn');
        setFeedback({ type: 'warn', text: res.message });
      } else if (res.ok) {
        playBeep('ok');
        setFeedback({ type: 'ok', text: res.message });
      } else {
        playBeep('err');
        setFeedback({ type: 'err', text: res.message });
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let rafId = 0;
    let active = true;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Caméra indisponible sur cet appareil (HTTPS requis). Utilisez la saisie directe ci-dessous.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if (!window.BarcodeDetector) {
          setDetectorSupported(false);
          return;
        }
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!active) return;
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                void handleDetected(codes[0].rawValue);
              }
            } catch {
              // Ignore single frame errors
            }
          }
          rafId = window.setTimeout(() => void tick(), 350);
        };
        void tick();
      } catch {
        setCameraError('Accès caméra refusé ou indisponible. Autorisez la caméra ou saisissez le code TKT-... ci-dessous.');
      }
    };

    void start();
    return () => {
      active = false;
      if (rafId) window.clearTimeout(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="px-5 py-3.5 bg-[#0c2340] text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Camera className="w-4 h-4 text-amber-400" /> Scanner Caméra QR Billet
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {cameraError ? (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 font-semibold">
              {cameraError}
            </div>
          ) : (
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-square max-h-72 mx-auto border-2 border-[#0c2340]">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-48 h-48 border-2 border-amber-400 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>
              {!detectorSupported && (
                <div className="absolute bottom-2 left-2 right-2 bg-amber-500/95 text-[#0c2340] text-[10px] font-bold px-2.5 py-1.5 rounded-lg text-center">
                  Navigateur sans détecteur QR natif — utilisez Chrome/Edge Android ou saisissez le code ci-dessous.
                </div>
              )}
            </div>
          )}

          {feedback && (
            <div
              className={`p-3 rounded-2xl text-xs font-extrabold flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : feedback.type === 'warn'
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-rose-100 text-rose-900 border border-rose-300'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="w-5 h-5 shrink-0 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!manualCode.trim()) return;
              await handleDetected(manualCode);
              setManualCode('');
            }}
            className="flex gap-2 pt-1"
          >
            <input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Ou saisir code billet (TKT-...)"
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono uppercase"
            />
            <button
              type="submit"
              disabled={busy || !manualCode.trim()}
              className="px-4 py-2 rounded-xl bg-[#0c2340] text-amber-300 text-xs font-extrabold disabled:opacity-50"
            >
              Valider
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
