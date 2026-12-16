import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  LogIn,
  Printer,
  QrCode,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

const APK_DOWNLOAD_URL =
  (import.meta.env.VITE_ANDROID_APK_URL as string | undefined) ||
  'https://github.com/radouane99/ENCG-ERP/releases/download/mobile-latest/ENCG-Fes-ERP.apk';

const CONTENT = {
  fr: {
    topBadge: 'ENCG Fès · Université Sidi Mohamed Ben Abdellah',
    loginBtn: 'Accéder au Portail Web',
    heroPill: 'Application Mobile Officielle · v1.2 Signée',
    heroTitle: 'Téléchargez l’application ENCG Fès ERP',
    heroSub:
      'Tout votre campus dans votre poche : Emploi du temps & Carte Étudiant QR hors-ligne, Appel en 2 clics pour les enseignants, notes LMD, guichet numérique et vie associative.',
    downloadApkBtn: 'Télécharger ENCG-Fes-ERP.apk',
    downloadSub: 'Android 8.0+ · Version Officielle Signée · Gratuit',
    whatsappBtn: 'Partager sur WhatsApp',
    copyBtn: 'Copier le lien /app',
    copied: 'Lien copié !',
    printBtn: 'Imprimer Affiche QR',
    qrTitle: 'Scannez pour télécharger',
    qrSub: 'Pointez l’appareil photo de votre téléphone sur ce QR Code pour lancer le téléchargement direct (.APK).',
    qrPageHint: 'Lien court officiel :',
    rolesTitle: 'Une interface dédiée pour chaque profil',
    roles: [
      { title: 'Étudiants', desc: 'Ma Journée, Carte QR hors-ligne, Notes, Convocations & Clubs' },
      { title: 'Enseignants', desc: 'Appel du Jour en 2 clics, Emploi du temps PDF & Notes Apogée' },
      { title: 'Administration', desc: 'Bureau Rapide, Guichet 1-clic, Campus TV & Contrôle Global' },
    ],
    stepsHeading: 'Installation en 3 étapes simples (30 secondes)',
    steps: [
      {
        num: '01',
        title: 'Téléchargez le fichier .APK',
        desc: 'Appuyez sur le bouton doré « Télécharger ENCG-Fes-ERP.apk » ci-dessus ou scannez le QR Code.',
      },
      {
        num: '02',
        title: 'Ouvrez & Autorisez l’installation',
        desc: 'Ouvrez le fichier téléchargé. Si Android le demande, activez « Autoriser depuis cette source » puis appuyez sur Installer.',
      },
      {
        num: '03',
        title: 'Connectez-vous en 1 clic',
        desc: 'Connectez-vous avec votre email institutionnel / mot de passe ou via « Continuer avec Google ».',
      },
    ],
    iosTitle: 'Vous utilisez un iPhone ou iPad (iOS) ?',
    iosDesc:
      'Ouvrez https://erp.irsale.fr dans Safari, appuyez sur l’icône Partager (carré avec flèche vers le haut) puis choisissez « Sur l’écran d’accueil ».',
    trust1: 'Signée officiellement ENCG Fès (R8)',
    trust2: 'Mode Hors-Ligne Amphithéâtre',
    trust3: 'Conforme Loi 09-08 (CNDP)',
    whatsappMsg:
      '📲 Téléchargez l’application officielle *ENCG Fès ERP* (Emploi du temps, Carte QR hors-ligne, Notes, Appel 2 clics & Clubs) : ',
  },
  ar: {
    topBadge: 'المدرسة الوطنية للتجارة والتسيير بفاس · جامعة سيدي محمد بن عبد الله',
    loginBtn: 'الدخول إلى البوابة',
    heroPill: 'التطبيق الرسمي للهاتف · النسخة الموقّعة v1.2',
    heroTitle: 'حمّل تطبيق ENCG Fès ERP الرسمي',
    heroSub:
      'الحرم الجامعي كامل في جيبك: استعمال الزمن وبطاقة الطالب QR بدون إنترنت، تسجيل الحضور في نقرتين للأساتذة، النقط، الشباك الرقمي والأندية الطلابية.',
    downloadApkBtn: 'تحميل تطبيق ENCG-Fes-ERP.apk',
    downloadSub: 'أندرويد 8.0 فما فوق · نسخة رسمية موقّعة · مجاناً',
    whatsappBtn: 'مشاركة عبر WhatsApp',
    copyBtn: 'نسخ الرابط /app',
    copied: 'تم نسخ الرابط!',
    printBtn: 'طباعة ملصق QR',
    qrTitle: 'امسح الرمز للتحميل المباشر',
    qrSub: 'وجّه كاميرا هاتفك نحو رمز QR لبدء تحميل ملف التطبيق (.APK) مباشرة.',
    qrPageHint: 'الرابط الرسمي القصير:',
    rolesTitle: 'واجهة مبسّطة ومخصّصة لكل فئة',
    roles: [
      { title: 'الطلبة', desc: 'يومي الدراسي، بطاقة QR بدون إنترنت، النقط، الاستدعاءات والأندية' },
      { title: 'الأساتذة', desc: 'تسجيل الحضور في نقرتين، جدول الحصص PDF وإدخال النقط' },
      { title: 'الإدارة', desc: 'مكتب اليوم السريع، الشباك الموحّد، شاشات Campus TV والمراقبة' },
    ],
    stepsHeading: 'طريقة التثبيت في 3 خطوات بسيطة (30 ثانية)',
    steps: [
      {
        num: '01',
        title: 'حمّل ملف التطبيق (.APK)',
        desc: 'اضغط على الزر الذهبي «تحميل تطبيق ENCG-Fes-ERP.apk» أعلاه أو امسح رمز QR.',
      },
      {
        num: '02',
        title: 'افتح الملف واسمح بالتثبيت',
        desc: 'افتح الملف المحمّل. إذا طلب الهاتف الإذن، فعّل خيار «السماح من هذا المصدر» ثم اضغط تثبيت (Installer).',
      },
      {
        num: '03',
        title: 'سجّل الدخول بنقرة واحدة',
        desc: 'ادخل ببريدك الأكاديمي وكلمة السر أو مباشرة عبر زر «Google».',
      },
    ],
    iosTitle: 'هل تستعمل جهاز iPhone أو iPad؟',
    iosDesc:
      'افتح الرابط https://erp.irsale.fr في متصفح Safari، اضغط على زر المشاركة (Share) ثم اختر «إضافة إلى الشاشة الرئيسية» (Sur l’écran d’accueil).',
    trust1: 'نسخة رسمية موقّعة ومؤمّنة (R8)',
    trust2: 'تعمل بدون إنترنت داخل المدرجات',
    trust3: 'مطابقة لقانون حماية المعطيات 09-08',
    whatsappMsg:
      '📲 حمّل التطبيق الرسمي *ENCG Fès ERP* (استعمال الزمن، بطاقة الطالب QR بدون إنترنت، النقط، الحضور والأندية): ',
  },
} as const;

export default function PublicAppDownloadPage() {
  const [lang, setLang] = useState<'fr' | 'ar'>('fr');
  const [copied, setCopied] = useState(false);
  const isRtl = lang === 'ar';
  const c = CONTENT[lang];

  const shortAppUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/app` : 'https://erp.irsale.fr/app';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shortAppUrl);
      setCopied(true);
      toast.success(c.copied);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Impossible de copier le lien.');
    }
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(`${c.whatsappMsg}${shortAppUrl}`);
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-gradient-to-b from-[#061224] via-[#0c2340] to-[#091a32] text-white font-sans selection:bg-[#DFA642] selection:text-[#0c2340]"
    >
      <ZelligeFrieze height={5} />

      {/* Top Navigation Bar */}
      <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/" className="inline-flex items-center gap-2.5 group">
          <span className="w-9 h-9 rounded-xl bg-[#DFA642]/15 border border-[#DFA642]/45 flex items-center justify-center text-[#DFA642]">
            <KhatamStar className="w-4 h-4" />
          </span>
          <span className="text-xs sm:text-sm font-extrabold tracking-tight text-white group-hover:text-[#DFA642] transition-colors">
            {c.topBadge}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-[#DFA642] transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'fr' ? 'العربية' : 'Français'}</span>
          </button>

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-extrabold text-white transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-[#DFA642]" />
            <span>{c.loginBtn}</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
        {/* Hero Grid: Left CTA + Right QR Poster Card */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/45 text-[#f4c869] text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{c.heroPill}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.12]">
              {c.heroTitle}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {c.heroSub}
            </p>

            {/* Primary Download & Share Buttons */}
            <div className="space-y-3 pt-1 print:hidden">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <a
                  href={APK_DOWNLOAD_URL}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-gradient-to-r from-[#DFA642] to-[#f2be5c] hover:from-[#e9b34f] hover:to-[#f6cb76] text-[#061224] font-black text-sm sm:text-base shadow-xl shadow-[#DFA642]/20 transition-all active:scale-[0.98]"
                >
                  <Download className="w-5 h-5 shrink-0" />
                  <span>{c.downloadApkBtn}</span>
                </a>

                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="inline-flex items-center justify-center gap-2 px-5 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm shadow-lg transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>{c.whatsappBtn}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
                <span>{c.downloadSub}</span>
                <span className="text-slate-600">•</span>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-[#f4c869] font-bold transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? c.copied : c.copyBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-slate-200 font-bold transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#DFA642]" />
                  <span>{c.printBtn}</span>
                </button>
              </div>
            </div>

            {/* 3 Trust Badges */}
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-bold text-slate-200">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/6 border border-white/10">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {c.trust1}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/6 border border-white/10">
                <WifiOff className="w-4 h-4 text-[#DFA642]" />
                {c.trust2}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/6 border border-white/10">
                <CheckCircle2 className="w-4 h-4 text-sky-400" />
                {c.trust3}
              </span>
            </div>
          </div>

          {/* Right Column: High-Contrast Printable QR Code Poster Card */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl bg-white text-[#0c2340] p-6 sm:p-8 shadow-2xl border-4 border-[#DFA642]">
              <div className="text-center space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0c2340] text-[#DFA642] text-[11px] font-black uppercase tracking-wider">
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{c.qrTitle}</span>
                </div>

                <div className="mx-auto w-fit p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 shadow-inner">
                  <QRCodeSVG
                    value={APK_DOWNLOAD_URL}
                    size={210}
                    level="H"
                    bgColor="#f8fafc"
                    fgColor="#0c2340"
                    includeMargin={false}
                  />
                </div>

                <p className="text-xs text-slate-600 font-medium leading-relaxed max-w-xs mx-auto">
                  {c.qrSub}
                </p>

                <div className="pt-2 border-t border-slate-200">
                  <p className="text-[11px] text-slate-500 font-semibold">{c.qrPageHint}</p>
                  <p className="text-sm font-black font-mono text-[#0c2340] mt-0.5">{shortAppUrl}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Visual Illustrated Installation Steps */}
        <section className="space-y-5">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Smartphone className="w-6 h-6 text-[#DFA642]" />
            <span>{c.stepsHeading}</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {c.steps.map((step, idx) => (
              <div
                key={step.num}
                className="relative overflow-hidden rounded-2xl bg-white/6 border border-[#DFA642]/30 p-5 space-y-4 backdrop-blur-md"
              >
                {/* Step Visual Illustration Box */}
                <div className="h-32 rounded-xl bg-gradient-to-br from-[#061224] to-[#133463] border border-white/10 flex items-center justify-center relative overflow-hidden">
                  <span className="absolute top-2.5 start-3 text-xs font-black px-2 py-0.5 rounded-md bg-[#DFA642] text-[#061224]">
                    {step.num}
                  </span>

                  {idx === 0 && (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-[#DFA642]/20 border border-[#DFA642] flex items-center justify-center text-[#DFA642] animate-bounce">
                        <Download className="w-6 h-6" />
                      </div>
                      <span className="px-3 py-1 rounded-full bg-white/10 text-[11px] font-mono font-bold text-[#f4c869]">
                        ENCG-Fes-ERP.apk
                      </span>
                    </div>
                  )}

                  {idx === 1 && (
                    <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white/8 border border-emerald-400/40">
                      <div className="w-9 h-5 rounded-full bg-emerald-500 flex items-center justify-end p-0.5">
                        <span className="w-4 h-4 rounded-full bg-white shadow" />
                      </div>
                      <span className="text-xs font-extrabold text-emerald-300">
                        Android · Installer ✓
                      </span>
                    </div>
                  )}

                  {idx === 2 && (
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <span className="text-[11px] font-extrabold text-white">
                        Email ENCG · Google SSO
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-[#f4c869]">{step.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3 Role Highlights */}
        <section className="rounded-2xl bg-white/5 border border-white/12 p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-black text-[#f4c869]">{c.rolesTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {c.roles.map((r) => (
              <div key={r.title} className="rounded-xl bg-[#061224]/60 border border-white/10 p-4">
                <p className="text-sm font-extrabold text-white">{r.title}</p>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{r.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* iPhone / iOS Safari PWA Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-[#133463] to-[#0c2340] border border-sky-400/30 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-sky-300">{c.iosTitle}</h3>
            <p className="text-xs text-slate-200 leading-relaxed">{c.iosDesc}</p>
          </div>
          <Link
            to="/login"
            className={cn(
              'shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-[#0c2340] text-xs font-black hover:bg-slate-100 transition-colors'
            )}
          >
            <span>{c.loginBtn}</span>
            <ArrowRight className={cn('w-3.5 h-3.5', isRtl && 'rotate-180')} />
          </Link>
        </section>
      </main>
    </div>
  );
}
