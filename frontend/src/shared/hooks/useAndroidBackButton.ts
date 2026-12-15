import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { isNativeMobileApp } from '@shared/lib/mobileAuth';

interface CapacitorAppPlugin {
  addListener?: (
    eventName: 'backButton',
    listenerFunc: (data: { canGoBack: boolean }) => void
  ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
  exitApp?: () => Promise<void> | void;
}

/**
 * Handles the Android hardware/gesture Back button inside the Capacitor APK:
 * - Navigates back in React Router history when on any sub-page.
 * - On /dashboard (root), requires double-press within 2 seconds to exit
 *   so users never close the app by accident.
 */
export function useAndroidBackButton(): void {
  const navigate = useNavigate();
  const location = useLocation();
  const lastBackPressRef = useRef<number>(0);

  useEffect(() => {
    if (!isNativeMobileApp() || typeof window === 'undefined') return;

    const handleBack = () => {
      const isHome = location.pathname === '/dashboard' || location.pathname === '/';
      if (!isHome && window.history.length > 1) {
        navigate(-1);
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        const capApp = (window as unknown as { Capacitor?: { Plugins?: { App?: CapacitorAppPlugin } } })
          .Capacitor?.Plugins?.App;
        void capApp?.exitApp?.();
      } else {
        lastBackPressRef.current = now;
        toast.info('Appuyez à nouveau sur Retour pour quitter ENCG Fès', {
          id: 'android-exit-confirm',
          duration: 2000,
        });
      }
    };

    // Listen to Capacitor / Cordova backbutton DOM event
    document.addEventListener('backbutton', handleBack, false);

    // Also attach Capacitor App plugin listener if present
    let removePluginListener: (() => void) | null = null;
    const capApp = (window as unknown as { Capacitor?: { Plugins?: { App?: CapacitorAppPlugin } } })
      .Capacitor?.Plugins?.App;

    if (typeof capApp?.addListener === 'function') {
      const maybePromise = capApp.addListener('backButton', () => {
        handleBack();
      });
      if (maybePromise && typeof (maybePromise as Promise<{ remove: () => Promise<void> }>).then === 'function') {
        void (maybePromise as Promise<{ remove: () => Promise<void> }>).then((handle) => {
          removePluginListener = () => void handle.remove();
        });
      } else if (maybePromise && typeof (maybePromise as { remove: () => void }).remove === 'function') {
        removePluginListener = () => (maybePromise as { remove: () => void }).remove();
      }
    }

    return () => {
      document.removeEventListener('backbutton', handleBack, false);
      removePluginListener?.();
    };
  }, [location.pathname, navigate]);
}
