import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { toast } from 'sonner';
import { requestPwaPushPermission, showNativePwaNotification } from '@shared/lib/pwaPush';

const DISMISS_KEY = 'encg_push_prompt_dismissed_v1';

/**
 * Compact 1-tap opt-in banner for native Push Notifications (Web PWA & Android).
 * Only shown when Notification API is supported, permission is still 'default', and user hasn't dismissed it.
 */
export default function PushNotificationBanner() {
  const [visible, setVisible] = useState(false);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
    if (Notification.permission !== 'default') return;
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // ignore storage errors
    }
    setVisible(true);
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleEnable = async () => {
    setRequesting(true);
    try {
      const result = await requestPwaPushPermission();
      if (result === 'granted') {
        setVisible(false);
        toast.success('Alertes push ENCG Fès activées !');
        void showNativePwaNotification(
          'ENCG Fès — Alertes activées',
          'Vous recevrez désormais vos notes, emplois du temps et validations en temps réel.',
          '/notifications'
        );
      } else if (result === 'denied') {
        handleDismiss();
        toast.info('Notifications bloquées dans les paramètres du navigateur.');
      }
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-[#0c2340]/15 bg-gradient-to-r from-[#0c2340]/[0.04] via-card to-amber-500/[0.06] px-3.5 py-2.5 shadow-2xs">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0c2340] text-amber-300 shadow-xs">
          <BellRing className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground truncate">
            Activer les alertes push ENCG Fès
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            Notes publiées, changements de salle, validations clubs & attestations en direct.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleEnable}
          disabled={requesting}
          className="rounded-lg bg-[#0c2340] px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-[#13325b] transition-colors cursor-pointer disabled:opacity-60"
        >
          {requesting ? 'Activation…' : 'Activer'}
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Fermer"
          className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
