import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  BellRing,
  CheckCircle2,
  Download,
  QrCode,
  Share,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { cn } from '@shared/lib/utils';

interface MobileAppDownloadSectionProps {
  lang: 'fr' | 'en' | 'ar';
  isRTL?: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const APK_DOWNLOAD_URL =
  (import.meta.env.VITE_ANDROID_APK_URL as string | undefined) ||
  'https://github.com/radouane99/ENCG-ERP/releases/download/mobile-latest/ENCG-Fes-ERP.apk';

const COPY = {
  fr: {
    badge: 'Application Mobile Officielle · ENCG Fès',
    title: 'Votre campus ENCG Fès dans votre poche',
    subtitle:
      'Accessible à tous les profils (Étudiants, Enseignants, RH, Scolarité, Clubs & Direction) avec une interface dédiée par rôle sur Android et iPhone.',
    f1: 'Emploi du temps & Carte QR 100% hors-ligne en amphi',
    f2: 'Notifications push en direct (notes, salles, validations)',
    f3: 'Scanner QR campus 1-clic (présence, cartes & certificats)',
    btnApk: 'Télécharger Android (.APK)',
    btnPwa: 'Installer sur ce téléphone',
    btnIos: 'Guide iPhone (Safari)',
    iosGuideTitle: 'Installation sur iPhone / iPad (10 secondes) :',
    iosStep1: '1. Ouvrez ce portail dans Safari et appuyez sur le bouton Partager',
    iosStep2: '2. Sélectionnez « Sur l’écran d’accueil » puis « Ajouter ».',
    qrTitle: 'Scanner pour ouvrir sur mobile',
    qrSubtitle: 'Scannez ce QR Code avec l’appareil photo de votre smartphone',
    installedNote: 'Application déjà installée sur cet appareil ✓',
  },
  en: {
    badge: 'Official Mobile App · ENCG Fes',
    title: 'Your ENCG Fes campus in your pocket',
    subtitle:
      'Built for every role (Students, Faculty, HR, Registrar, Clubs & Leadership) with a role-dedicated interface on Android and iPhone.',
    f1: '100% offline timetable & Student QR Card in amphitheaters',
    f2: 'Real-time push alerts (grades, room changes, approvals)',
    f3: '1-click campus QR scanner (attendance, ID cards & certificates)',
    btnApk: 'Download Android (.APK)',
    btnPwa: 'Install on this phone',
    btnIos: 'iPhone Guide (Safari)',
    iosGuideTitle: 'Install on iPhone / iPad (10 seconds):',
    iosStep1: '1. Open this portal in Safari and tap the Share button',
    iosStep2: '2. Tap “Add to Home Screen” then “Add”.',
    qrTitle: 'Scan to open on mobile',
    qrSubtitle: 'Point your smartphone camera at this QR Code',
    installedNote: 'App already installed on this device ✓',
  },
  ar: {
    badge: 'التطبيق الرسمي للهاتف · ENCG فاس',
    title: 'الحرم الجامعي ENCG فاس في جيبك',
    subtitle:
      'متاح لجميع المستخدمين (الطلبة، الأساتذة، الموارد البشرية، مصلحة الشؤون الطلابية، الأندية والإدارة) بواجهة مخصصة لكل دور على Android و iPhone.',
    f1: 'استعمال الزمن وبطاقة الطالب QR بدون إنترنت داخل المدرجات',
    f2: 'إشعارات فورية (النقط، تغيير القاعات، الموافقات)',
    f3: 'ماسح QR سريع للحرم الجامعي (الحضور، البطاقات والشهادات)',
    btnApk: 'تحميل تطبيق Android (.APK)',
    btnPwa: 'تثبيت على هذا الهاتف',
    btnIos: 'دليل iPhone (Safari)',
    iosGuideTitle: 'التثبيت على iPhone / iPad في 10 ثوانٍ:',
    iosStep1: '1. افتح البوابة عبر متصفح Safari واضغط على زر المشاركة',
    iosStep2: '2. اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».',
    qrTitle: 'امسح الرمز للفتح على الهاتف',
    qrSubtitle: 'وجّه كاميرا هاتفك نحو رمز QR للتثبيت السريع',
    installedNote: 'التطبيق مثبت بالفعل على هذا الجهاز ✓',
  },
} as const;

export default function MobileAppDownloadSection({
  lang,
  isRTL = false,
}: MobileAppDownloadSectionProps) {
  const c = COPY[lang] || COPY.fr;
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/login` : 'https://erp.irsale.fr/login';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setShowIosGuide((v) => !v);
    }
  };

  return (
    <section
      id="application-mobile"
      dir={isRTL ? 'rtl' : 'ltr'}
      className="relative overflow-hidden border-t border-[var(--portal-line)] bg-gradient-to-br from-[#0B1F3F] via-[#0F2952] to-[#133463] py-14 sm:py-16 text-white"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left: Pitch + Features + Actions */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-bold text-amber-300">
              <Smartphone className="h-3.5 w-3.5" />
              <span>{c.badge}</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {c.title}
            </h2>

            <p className="text-sm sm:text-base leading-relaxed text-slate-200/90 max-w-2xl">
              {c.subtitle}
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <li className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-100">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                <span>{c.f1}</span>
              </li>
              <li className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-100">
                <BellRing className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                <span>{c.f2}</span>
              </li>
              <li className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-100">
                <QrCode className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                <span>{c.f3}</span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-[#0B1F3F] shadow-lg hover:bg-amber-300 transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>{c.btnApk}</span>
              </a>

              {!isInstalled ? (
                <button
                  type="button"
                  onClick={() => void handleInstallPwa()}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Share className="h-4 w-4 text-amber-300" />
                  <span>{deferredPrompt ? c.btnPwa : c.btnIos}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  {c.installedNote}
                </span>
              )}
            </div>

            {showIosGuide && (
              <div className="rounded-xl border border-amber-300/30 bg-[#08162E]/80 p-4 text-xs text-slate-200 space-y-1.5 max-w-xl">
                <p className="font-bold text-amber-300">{c.iosGuideTitle}</p>
                <p>{c.iosStep1}</p>
                <p>{c.iosStep2}</p>
              </div>
            )}
          </div>

          {/* Right: Official Scannable QR Code Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div
              className={cn(
                'w-full max-w-xs rounded-2xl border border-amber-300/30 bg-white p-6 text-center text-[#0B1F3F] shadow-2xl'
              )}
            >
              <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3F]/10 px-3 py-1 text-[11px] font-extrabold text-[#0B1F3F]">
                <QrCode className="h-3.5 w-3.5 text-[#C88A1B]" />
                <span>ENCG FÈS · MOBILE</span>
              </div>

              <div className="mx-auto flex items-center justify-center rounded-xl border-2 border-[#0B1F3F]/10 bg-white p-3">
                <QRCodeSVG
                  value={portalUrl}
                  size={176}
                  level="M"
                  fgColor="#0B1F3F"
                  bgColor="#FFFFFF"
                />
              </div>

              <p className="mt-4 text-sm font-extrabold text-[#0B1F3F]">{c.qrTitle}</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{c.qrSubtitle}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
