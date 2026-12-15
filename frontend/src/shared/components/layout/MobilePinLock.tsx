import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Delete, Lock, LogOut, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@stores/authStore';
import { cn } from '@shared/lib/utils';
import {
  hashPin,
  hasUserPin,
  PIN_HASH_PREFIX,
  PIN_LOCKED_PREFIX,
} from '@shared/lib/mobilePin';

const AUTO_LOCK_MS = 5 * 60 * 1000; // 5 minutes in background

interface MobilePinLockProps {
  setupOpen: boolean;
  onCloseSetup: () => void;
  locked: boolean;
  onSetLocked: (locked: boolean) => void;
  onPinChanged: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export default function MobilePinLock({
  setupOpen,
  onCloseSetup,
  locked,
  onSetLocked,
  onPinChanged,
}: MobilePinLockProps) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const [entered, setEntered] = useState('');
  const [setupStep, setSetupStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);

  const hiddenAtRef = useRef<number | null>(null);

  // Auto-lock after 5 minutes when tab/app goes to background (only if PIN is enabled)
  useEffect(() => {
    if (!user?.id) return;

    const onVisibility = () => {
      if (!hasUserPin(user.id)) return;
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenAtRef.current) {
        if (Date.now() - hiddenAtRef.current >= AUTO_LOCK_MS) {
          try {
            window.sessionStorage.setItem(`${PIN_LOCKED_PREFIX}${user.id}`, '1');
          } catch {
            // ignore
          }
          onSetLocked(true);
        }
        hiddenAtRef.current = null;
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [user?.id, onSetLocked]);

  // Reset form state when opening setup or lock overlay
  useEffect(() => {
    if (setupOpen || locked) {
      setEntered('');
      setErrorMsg(null);
      setSetupStep('create');
      setFirstPin('');
    }
  }, [setupOpen, locked]);

  const handleSignOutFallback = useCallback(async () => {
    if (user?.id) {
      try {
        window.sessionStorage.removeItem(`${PIN_LOCKED_PREFIX}${user.id}`);
      } catch {
        // ignore
      }
    }
    onSetLocked(false);
    await logout();
    navigate('/login');
  }, [user?.id, onSetLocked, logout, navigate]);

  const processCompletePin = useCallback(
    async (code: string) => {
      if (!user?.id) return;

      if (setupOpen) {
        if (setupStep === 'create') {
          setFirstPin(code);
          setEntered('');
          setSetupStep('confirm');
          setErrorMsg(null);
          return;
        }
        if (code !== firstPin) {
          setErrorMsg('Les deux codes PIN ne correspondent pas. Réessayez.');
          setEntered('');
          setFirstPin('');
          setSetupStep('create');
          return;
        }
        const hashed = await hashPin(code, user.id);
        try {
          window.localStorage.setItem(`${PIN_HASH_PREFIX}${user.id}`, hashed);
        } catch {
          // ignore
        }
        onPinChanged();
        onCloseSetup();
        toast.success('Code PIN rapide (4 chiffres) activé avec succès !');
        return;
      }

      if (locked) {
        const stored = window.localStorage.getItem(`${PIN_HASH_PREFIX}${user.id}`);
        const candidate = await hashPin(code, user.id);
        if (stored && candidate === stored) {
          try {
            window.sessionStorage.removeItem(`${PIN_LOCKED_PREFIX}${user.id}`);
          } catch {
            // ignore
          }
          setAttempts(0);
          setEntered('');
          setErrorMsg(null);
          onSetLocked(false);
          toast.success('Session déverrouillée');
        } else {
          const nextAttempts = attempts + 1;
          setAttempts(nextAttempts);
          setEntered('');
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate([40, 30, 40]);
          }
          if (nextAttempts >= 5) {
            toast.error('Trop de tentatives. Veuillez vous reconnecter.');
            void handleSignOutFallback();
          } else {
            setErrorMsg(`Code PIN incorrect (${5 - nextAttempts} essai(s) restant(s)).`);
          }
        }
      }
    },
    [
      user?.id,
      setupOpen,
      setupStep,
      firstPin,
      locked,
      attempts,
      onPinChanged,
      onCloseSetup,
      onSetLocked,
      handleSignOutFallback,
    ]
  );

  const handleDigitPress = (key: string) => {
    if (key === '') return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }
    if (key === 'del') {
      setEntered((prev) => prev.slice(0, -1));
      setErrorMsg(null);
      return;
    }
    if (entered.length >= 4) return;
    const next = `${entered}${key}`;
    setEntered(next);
    setErrorMsg(null);
    if (next.length === 4) {
      void processCompletePin(next);
    }
  };

  if ((!setupOpen && !locked) || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#08162E]/95 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={setupOpen ? 'Configurer le code PIN' : 'Déverrouiller ENCG Fès ERP'}
    >
      <div className="relative w-full max-w-xs rounded-3xl border border-amber-400/25 bg-[#0c2340] p-6 text-center text-white shadow-2xl">
        {setupOpen && !locked && (
          <button
            type="button"
            onClick={onCloseSetup}
            aria-label="Fermer"
            className="absolute end-4 top-4 rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/30">
          {setupOpen ? <ShieldCheck className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
        </div>

        <h2 className="text-base font-extrabold tracking-tight">
          {setupOpen
            ? setupStep === 'create'
              ? 'Créer votre Code PIN'
              : 'Confirmer votre Code PIN'
            : 'Session Verrouillée'}
        </h2>
        <p className="mt-1 text-xs text-slate-300 truncate">
          {setupOpen
            ? 'Protégez votre accès mobile en 4 chiffres'
            : user?.name || 'ENCG Fès — Accès sécurisé'}
        </p>

        {/* 4 PIN Dots */}
        <div className="my-6 flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={cn(
                'h-3.5 w-3.5 rounded-full border-2 transition-all duration-150',
                entered.length > idx
                  ? 'scale-110 border-amber-300 bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.7)]'
                  : 'border-white/30 bg-transparent'
              )}
            />
          ))}
        </div>

        {errorMsg && (
          <p className="mb-4 rounded-xl bg-rose-500/20 border border-rose-400/30 px-3 py-1.5 text-[11px] font-semibold text-rose-200">
            {errorMsg}
          </p>
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3">
          {DIGITS.map((digit, i) => {
            if (digit === '') {
              return <div key={i} />;
            }
            if (digit === 'del') {
              return (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigitPress('del')}
                  aria-label="Effacer"
                  className="flex h-13 items-center justify-center rounded-2xl bg-white/5 text-slate-200 hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
                >
                  <Delete className="h-5 w-5" />
                </button>
              );
            }
            return (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigitPress(digit)}
                className="flex h-13 items-center justify-center rounded-2xl bg-white/10 text-lg font-extrabold text-white hover:bg-white/20 active:scale-95 transition-all cursor-pointer"
              >
                {digit}
              </button>
            );
          })}
        </div>

        {locked && (
          <button
            type="button"
            onClick={() => void handleSignOutFallback()}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Code oublié ? Se déconnecter</span>
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
