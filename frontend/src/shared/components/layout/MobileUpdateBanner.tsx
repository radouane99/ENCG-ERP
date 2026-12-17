import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Sparkles, X } from 'lucide-react';
import api from '@shared/lib/api';
import {
  isNativeMobileApp,
  isNewerSemver,
  MOBILE_APP_VERSION,
} from '@shared/lib/mobileAuth';

interface MobileAppReleaseInfo {
  latest_version: string;
  min_version?: string;
  download_url?: string;
  release_notes?: string;
}

const DISMISS_KEY = 'encg_mobile_update_dismissed_v1';

/**
 * Silent In-App APK Update Banner.
 * Strictly renders inside the native Android APK when the backend advertises a newer
 * MOBILE_APP_LATEST_VERSION than the bundled MOBILE_APP_VERSION.
 */
export default function MobileUpdateBanner() {
  const { i18n } = useTranslation('common');
  const [release, setRelease] = useState<MobileAppReleaseInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!isNativeMobileApp()) return;
    let active = true;

    api
      .get('/v1/public/system-status', { suppressToast: true } as any)
      .then((res) => {
        if (!active) return;
        const info = res.data?.data?.mobile_app as MobileAppReleaseInfo | undefined;
        if (!info?.latest_version) return;
        if (!isNewerSemver(info.latest_version, MOBILE_APP_VERSION)) return;

        try {
          if (window.localStorage.getItem(DISMISS_KEY) === info.latest_version) {
            return;
          }
        } catch {
          // ignore storage errors
        }
        setRelease(info);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  if (!release || dismissed) return null;

  const isAr = i18n.language.startsWith('ar');
  const targetUrl = release.download_url || 'https://erp.irsale.fr/app';

  const handleUpdateClick = () => {
    const bridge = (
      window as unknown as { EncgNative?: { openExternalUrl?: (u: string) => void } }
    ).EncgNative;
    if (typeof bridge?.openExternalUrl === 'function') {
      bridge.openExternalUrl(targetUrl);
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, release.latest_version);
    } catch {
      // ignore
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="mb-3 rounded-2xl bg-gradient-to-r from-[#0B1F3F] via-[#133463] to-[#0B1F3F] text-white border border-[#DFA642]/45 px-3.5 py-2.5 shadow-md flex items-center justify-between gap-2.5"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-8 h-8 rounded-xl bg-[#DFA642]/15 border border-[#DFA642]/40 text-[#DFA642] flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-[#f4c869] truncate">
            {isAr
              ? `تتوفر نسخة جديدة (v${release.latest_version}) من تطبيق ENCG Fès`
              : `Nouvelle version v${release.latest_version} disponible`}
          </p>
          <p className="text-[11px] text-slate-300 truncate">
            {isAr
              ? 'تحديث سريع بنقرة واحدة للحصول على آخر التحسينات'
              : release.release_notes || 'Mettre à jour en 1 clic'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleUpdateClick}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#DFA642] hover:bg-[#eab652] text-[#0B1F3F] text-[11px] font-black transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isAr ? 'تحديث' : 'Mettre à jour'}</span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={isAr ? 'إغلاق' : 'Fermer'}
          className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
