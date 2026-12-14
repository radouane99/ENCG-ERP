import '../public-portal.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  Lock,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/shared/lib/api';
import { normalizeLocale } from '@shared/lib/locale';
import PhotoCropperModal from '@/shared/components/ui/PhotoCropperModal';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import CadreGradeCombobox from '@features/admin/components/CadreGradeCombobox';
import {
  OfficialStaffCardRecto,
  OfficialStaffCardVerso,
  type StaffProCardData,
} from '@features/admin/components/OfficialStaffProCard';

const INITIAL_FORM = {
  last_name: '',
  first_name: '',
  full_name_ar: '',
  cin: '',
  som_number: '',
  cadre: 'Administrateur 2ème Grade',
  cadre_ar: 'متصرف من الدرجة الثانية',
  service: 'Administration Générale',
  workplace: 'ENCG Fès — USMBA',
  email: '',
  phone: '',
  photo_url: '',
};

const COPY = {
  fr: {
    back: 'Portail ENCG Fès',
    session: 'Session',
    loading: 'Initialisation de la session chiffrée (10 min)…',
    invalidTitle: 'Lien de formulaire invalide ou révoqué',
    invalidBody: 'Veuillez demander un lien valide au service des Ressources Humaines / Administration de l’ENCG Fès.',
    expiredTitle: 'Session expirée par sécurité (10 min)',
    expiredBody:
      'Afin de protéger vos données personnelles (Loi 09-08 CNDP), cette session temporaire a été automatiquement clôturée et les champs saisis ont été effacés de la mémoire du navigateur.',
    reopenBtn: 'Ouvrir une nouvelle session sécurisée (10 min)',
    doneTitle: 'Dossier chiffré & transmis avec succès',
    doneBody:
      'Vos informations (FR & AR) ainsi que votre photo 35×45 mm ont été chiffrées (AES-256) et transmises au studio d’impression des cartes professionnelles de l’ENCG Fès. Cette session à usage unique est maintenant fermée.',
    refLabel: 'Référence',
    doneFoot: 'Protection des données : chiffrement AES-256 au repos · Conforme CNDP Loi 09-08.',
    heroKicker: 'Collecte Officielle — Carte Professionnelle d’État (Sans compte requis)',
    heroTitle: 'Fiche d’identité & Photo 35×45 mm — Aperçu 360° Recto / Verso',
    heroSub: 'Vos données sont protégées par une session temporaire à usage unique (10 minutes) et chiffrées en AES-256 dès l’envoi.',
    badgeAes: 'Chiffrement AES-256',
    badgeCndp: 'CNDP · Loi 09-08',
    step1: 'Identité FR/AR',
    step2: 'Cadre & Service',
    step3: 'Photo 35×45',
    lastName: 'Nom *',
    firstName: 'Prénom *',
    fullNameAr: 'Nom complet en Arabe (الاسم الكامل)',
    cin: 'C.I.N *',
    som: 'N° SOM / DRPP *',
    cadre: 'Cadre / Grade (الإطار) *',
    cadreFrPh: 'Cadre en français',
    cadreArPh: 'الإطار بالعربية',
    service: 'Service / Unité *',
    servicePh: 'Ex : Service de la Scolarité, Informatique…',
    email: 'Email (optionnel)',
    phone: 'Téléphone (optionnel)',
    photoTitle: 'Photo d’identité (35×45 mm)',
    photoSub: 'Recadrage auto + contrôle qualité PVC.',
    photoChange: 'Changer',
    photoPick: 'Photo',
    qualityOk: (w: number, h: number) => `Qualité PVC optimale (${w}×${h} px · Luminosité OK)`,
    qualityWarn: 'Attention qualité',
    submitBtn: 'Chiffrer & Envoyer mon dossier à l’Administration',
    stageTitle: (verso: boolean) => `Vision 360° Interactive · ${verso ? 'Verso (Dos Légal)' : 'Recto (Face Officielle)'}`,
    stageSub: 'Glissez la carte ou utilisez les commandes pour inspecter le Recto et le Verso en 3D.',
    recto: 'Recto',
    verso: 'Verso',
    footTip: 'Vérifiez l’orthographe FR/AR, le C.I.N et le N° SOM avant validation.',
    footSec: 'Fermeture automatique après 10 min d’ouverture',
    missingFields: 'Veuillez renseigner votre Nom, Prénom, C.I.N et N° SOM / DRPP.',
    expiredToast: 'Session expirée. Veuillez ouvrir une nouvelle session sécurisée.',
    successToast: 'Fiche chiffrée (AES-256) et transmise à l’administration.',
    dupCard: (num?: string | null) =>
      `Doublon détecté : une carte professionnelle active existe déjà pour ce C.I.N ou N° SOM / DRPP${num ? ` (${num})` : ''}.`,
    dupPending: 'Doublon détecté : une demande en cours existe déjà pour ce C.I.N ou N° SOM / DRPP.',
  },
  ar: {
    back: 'بوابة ENCG فاس',
    session: 'الجلسة',
    loading: 'جارٍ تهيئة الجلسة المشفرة (10 دقائق)…',
    invalidTitle: 'رابط الاستمارة غير صالح أو تم إلغاؤه',
    invalidBody: 'يرجى طلب رابط جديد صالح من مصلحة الموارد البشرية / إدارة المدرسة الوطنية للتجارة والتسيير بفاس.',
    expiredTitle: 'انتهت مدة الجلسة حفاظاً على الأمان (10 دقائق)',
    expiredBody:
      'حمايةً لمعطياتكم الشخصية وفق القانون 09-08 (CNDP)، تم إغلاق هذه الجلسة المؤقتة تلقائياً ومسح جميع البيانات المدخلة من ذاكرة المتصفح.',
    reopenBtn: 'فتح جلسة آمنة جديدة (10 دقائق)',
    doneTitle: 'تم تشفير وإرسال ملفك بنجاح',
    doneBody:
      'تم تشفير معلوماتك (بالفرنسية والعربية) وصورتك الشخصية 35×45 ملم بتقنية AES-256 وإرسالها إلى مصلحة طبع البطاقات المهنية لـ ENCG فاس. تم إغلاق هذه الجلسة ذات الاستخدام الواحد.',
    refLabel: 'المرجع',
    doneFoot: 'حماية المعطيات : تشفير AES-256 · مطابق للقانون المغربي 09-08 (CNDP).',
    heroKicker: 'جمع المعطيات الرسمي — البطاقة المهنية للدولة (بدون حساب)',
    heroTitle: 'بطاقة المعلومات والصورة 35×45 ملم — معاينة تفاعلية 360° للوجه والظهر',
    heroSub: 'معطياتك محمية بجلسة مؤقتة ذات استخدام واحد (10 دقائق) ومشفرة بتقنية AES-256 فور الإرسال.',
    badgeAes: 'تشفير AES-256',
    badgeCndp: 'القانون 09-08 · CNDP',
    step1: 'الهوية فرنسي/عربي',
    step2: 'الإطار والمصلحة',
    step3: 'الصورة 35×45',
    lastName: 'النسب بالفرنسية (Nom) *',
    firstName: 'الاسم بالفرنسية (Prénom) *',
    fullNameAr: 'الاسم والنسب الكامل بالعربية',
    cin: 'رقم البطاقة الوطنية (C.I.N) *',
    som: 'رقم التأجير (SOM / DRPP) *',
    cadre: 'الإطار / الدرجة *',
    cadreFrPh: 'الإطار بالفرنسية',
    cadreArPh: 'الإطار بالعربية',
    service: 'المصلحة / الوحدة *',
    servicePh: 'مثال : مصلحة الشؤون الطلابية، المعلوميات…',
    email: 'البريد الإلكتروني (اختياري)',
    phone: 'رقم الهاتف (اختياري)',
    photoTitle: 'الصورة الشخصية (35×45 ملم)',
    photoSub: 'تأطير تلقائي للوجه + فحص جودة الطبع PVC.',
    photoChange: 'تغيير',
    photoPick: 'اختيار صورة',
    qualityOk: (w: number, h: number) => `جودة PVC ممتازة (${w}×${h} بكسل · إضاءة جيدة)`,
    qualityWarn: 'تنبيه الجودة',
    submitBtn: 'تشفير وإرسال الملف إلى الإدارة',
    stageTitle: (verso: boolean) => `معاينة ثلاثية الأبعاد 360° · ${verso ? 'الظهر (البيانات القانونية)' : 'الوجه (البطاقة الرسمية)'}`,
    stageSub: 'اسحب البطاقة أو استعمل الأزرار لمعاينة الوجه والظهر بتقنية 360°.',
    recto: 'الوجه',
    verso: 'الظهر',
    footTip: 'تحقق من صحة الاسم بالفرنسية والعربية ورقم CIN ورقم التأجير قبل الإرسال.',
    footSec: 'إغلاق تلقائي للجلسة بعد 10 دقائق',
    missingFields: 'يرجى إدخال النسب والاسم ورقم البطاقة الوطنية ورقم التأجير (SOM).',
    expiredToast: 'انتهت مدة الجلسة. يرجى فتح جلسة آمنة جديدة.',
    successToast: 'تم تشفير الملف (AES-256) وإرساله إلى الإدارة بنجاح.',
    dupCard: (num?: string | null) =>
      `تنبيه تكرار : توجد بالفعل بطاقة مهنية نشطة بنفس رقم البطاقة الوطنية أو رقم التأجير${num ? ` (${num})` : ''}.`,
    dupPending: 'تنبيه تكرار : يوجد بالفعل طلب قيد المعالجة بنفس رقم البطاقة الوطنية أو رقم التأجير.',
  },
};

interface PhotoQualityReport {
  ok: boolean;
  width: number;
  height: number;
  brightness: number;
  warnings: string[];
}

function analyzePortraitQuality(dataUri: string, isRTL: boolean): Promise<PhotoQualityReport> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      const warnings: string[] = [];
      if (width < 300 || height < 380) {
        warnings.push(
          isRTL
            ? `دقة منخفضة (${width}×${height} بكسل — يُنصح بـ ≥ 300×380)`
            : `Résolution faible (${width}×${height} px — recommandé ≥ 300×380 px)`
        );
      }

      let brightness = 150;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 82;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, 64, 82);
          const { data } = ctx.getImageData(0, 0, 64, 82);
          let sum = 0;
          const pixels = data.length / 4;
          for (let i = 0; i < data.length; i += 4) {
            sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          }
          brightness = Math.round(sum / pixels);
          if (brightness < 65) {
            warnings.push(isRTL ? 'الصورة مظلمة جداً — يُفضل إضاءة أمامية' : 'Photo trop sombre — privilégiez un éclairage de face');
          }
          if (brightness > 240) {
            warnings.push(isRTL ? 'إضاءة الصورة مفرطة' : 'Photo surexposée / trop claire');
          }
        }
      } catch {
        // ignore
      }

      resolve({ ok: warnings.length === 0, width, height, brightness, warnings });
    };
    img.onerror = () =>
      resolve({
        ok: false,
        width: 0,
        height: 0,
        brightness: 0,
        warnings: [isRTL ? 'تعذر فحص جودة الصورة' : 'Impossible de vérifier la qualité de l’image'],
      });
    img.src = dataUri;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier photo.'));
    reader.readAsDataURL(file);
  });
}

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function StaffCardSelfServicePage() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const { i18n } = useTranslation();
  const [lang, setLang] = useState<'fr' | 'ar'>(() =>
    normalizeLocale(i18n.resolvedLanguage || i18n.language) === 'ar' ? 'ar' : 'fr'
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );
  const isRTL = lang === 'ar';
  const t = COPY[lang];
  const token = (paramToken || searchParams.get('token') || '').trim();

  const toggleLanguage = (next: 'fr' | 'ar') => {
    setLang(next);
    void i18n.changeLanguage(next);
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
      }
      return next;
    });
  };

  const [checking, setChecking] = useState(true);
  const [validLink, setValidLink] = useState(false);
  const [sessionTicket, setSessionTicket] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number>(600);
  const [sessionExpired, setSessionExpired] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [photoQuality, setPhotoQuality] = useState<PhotoQualityReport | null>(null);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    exists: boolean;
    reason: 'card_active' | 'submission_pending' | null;
    card_number?: string | null;
  } | null>(null);
  const [customCadre, setCustomCadre] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  // 360° Interactive Card Stage State + Responsive Mobile Scale (390px safe)
  const [rotateY, setRotateY] = useState(0);
  const [tiltX, setTiltX] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);
  const [cardScale, setCardScale] = useState(1);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startAngle: number }>({
    active: false,
    startX: 0,
    startAngle: 0,
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const available = Math.max(240, el.clientWidth - 36);
      setCardScale(Math.min(1.24, Math.max(0.55, available / 476)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [validLink, sessionExpired, submittedRef]);

  const openSecureSession = useCallback(async () => {
    if (!token) {
      setChecking(false);
      setValidLink(false);
      return;
    }
    setChecking(true);
    setSessionExpired(false);
    setSubmittedRef(null);
    try {
      const res = await api.get(`/v1/public/staff-card-form/${encodeURIComponent(token)}`, {
        suppressToast: true,
      } as any);
      if (res.data?.valid && res.data?.data?.session_ticket) {
        setValidLink(true);
        setSessionTicket(String(res.data.data.session_ticket));
        setSecondsLeft(Number(res.data.data.expires_in) || 600);
      } else {
        setValidLink(false);
      }
    } catch {
      setValidLink(false);
    } finally {
      setChecking(false);
    }
  }, [token]);

  useEffect(() => {
    void openSecureSession();
  }, [openSecureSession]);

  // Live debounced duplicate check by CIN or SOM/DRPP
  useEffect(() => {
    if (!validLink || !token || sessionExpired || submittedRef) return;
    const cin = form.cin.trim();
    const som = form.som_number.trim();
    if (cin.length < 4 && som.length < 4) {
      setDuplicateInfo(null);
      return;
    }
    let cancelled = false;
    const handle = window.setTimeout(async () => {
      try {
        const res = await api.post(
          `/v1/public/staff-card-form/${encodeURIComponent(token)}/check-duplicate`,
          { cin, som_number: som },
          { suppressToast: true } as any
        );
        if (!cancelled) {
          setDuplicateInfo(res.data?.data || null);
        }
      } catch {
        // ignore transient network error
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [form.cin, form.som_number, validLink, token, sessionExpired, submittedRef]);

  // Strict 10-minute session countdown + automatic memory wipe on expiration
  useEffect(() => {
    if (!validLink || sessionExpired || submittedRef) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setSessionExpired(true);
          setSessionTicket('');
          setForm(INITIAL_FORM);
          setCropFile(null);
          setPhotoQuality(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [validLink, sessionExpired, submittedRef]);

  // Smooth 360° auto-rotation loop
  useEffect(() => {
    if (!autoSpin) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setRotateY((prev) => (prev + dt * 42) % 360);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoSpin]);

  const year = new Date().getFullYear();
  const previewCard: StaffProCardData = {
    id: 'preview',
    card_number: `ENCG-PRO-${year}-XXXX`,
    last_name: form.last_name || 'BENALI',
    first_name: form.first_name || 'KARIM',
    full_name_ar: form.full_name_ar || 'بنعلي كريم',
    cin: form.cin || 'CD458912',
    som_number: form.som_number || '1842930',
    cadre: form.cadre || INITIAL_FORM.cadre,
    cadre_ar: form.cadre_ar || '',
    service: form.service || 'Administration Générale',
    workplace: form.workplace || 'ENCG Fès — USMBA',
    valid_until: `31/12/${year + 2}`,
    photo_url: form.photo_url || null,
  };

  const normalizedAngle = ((rotateY % 360) + 360) % 360;
  const isShowingVerso = normalizedAngle > 90 && normalizedAngle < 270;

  const step1Done = Boolean(form.last_name.trim() && form.first_name.trim() && form.cin.trim() && form.som_number.trim());
  const step2Done = Boolean(form.cadre.trim() && form.service.trim());
  const step3Done = Boolean(form.photo_url);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setAutoSpin(false);
    dragRef.current = { active: true, startX: e.clientX, startAngle: rotateY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    setRotateY(dragRef.current.startAngle + dx * 0.65);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sessionExpired || !sessionTicket) {
      toast.error(t.expiredToast);
      return;
    }
    if (!step1Done) {
      toast.error(t.missingFields);
      return;
    }
    if (duplicateInfo?.exists) {
      toast.error(
        duplicateInfo.reason === 'card_active'
          ? t.dupCard(duplicateInfo.card_number)
          : t.dupPending
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post(`/v1/public/staff-card-form/${encodeURIComponent(token)}`, {
        ...form,
        photo_url: form.photo_url || null,
        session_ticket: sessionTicket,
      });
      setSubmittedRef(res.data?.data?.id || 'OK');
      setSessionTicket('');
      setForm(INITIAL_FORM);
      setPhotoQuality(null);
      toast.success(t.successToast);
    } catch (err: any) {
      const code = err?.response?.data?.code;
      if (code === 'SESSION_EXPIRED' || code === 'SESSION_REPLAY') {
        setSessionExpired(true);
        setSessionTicket('');
        setForm(INITIAL_FORM);
      }
      toast.error(err?.response?.data?.message || 'Erreur lors de l’envoi de votre dossier.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-[#0A1E3D] dark:text-slate-100 placeholder:text-slate-400 focus:border-[#133A72] focus:ring-2 focus:ring-[#133A72]/15 focus:outline-none transition-all';

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="public-portal min-h-screen text-[#0A1E3D] dark:text-slate-100 flex flex-col overflow-x-hidden"
    >
      {/* Royal ENCG Header with Language (FR/AR) + Dark Mode + 10-min Countdown */}
      <header className="bg-[#0B1F3F] text-white shadow-sm sticky top-0 z-30">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white shrink-0">
            <ArrowLeft className={`h-4 w-4 text-[#DFA642] ${isRTL ? 'rotate-180' : ''}`} />
            <span className="hidden sm:inline">{t.back}</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {validLink && !sessionExpired && !submittedRef && (
              <div
                dir="ltr"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-mono font-bold border ${secondsLeft <= 120
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 animate-pulse'
                    : 'bg-white/10 text-[#F4D37E] border-[#DFA642]/40'
                  }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {t.session} : {formatMmSs(secondsLeft)}
                </span>
              </div>
            )}

            {/* Bilingual Language Switcher FR / العربية */}
            <div className="inline-flex items-center rounded-lg bg-white/10 p-0.5 border border-white/15">
              <button
                type="button"
                onClick={() => toggleLanguage('fr')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${lang === 'fr' ? 'bg-[#DFA642] text-[#0B1F3F]' : 'text-slate-200 hover:text-white'
                  }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('ar')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${lang === 'ar' ? 'bg-[#DFA642] text-[#0B1F3F]' : 'text-slate-200 hover:text-white'
                  }`}
              >
                <Globe className="h-3 w-3" />
                <span>العربية</span>
              </button>
            </div>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Basculer le thème"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[#F4D37E] cursor-pointer"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#DFA642]">
              <KhatamStar size={10} />
              <span>MESRSI · ENCG Fès</span>
            </span>
          </div>
        </div>
        <ZelligeFrieze height={5} />
      </header>

      <main className="relative mx-auto w-full max-w-7xl flex-1 px-3 sm:px-6 py-3 sm:py-4">
        <ZelligeCornerWatermark side="start" />
        <ZelligeCornerWatermark side="end" />
        {checking ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-500 dark:text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin text-[#133A72] dark:text-[#DFA642]" />
            <p className="text-sm font-medium">{t.loading}</p>
          </div>
        ) : !validLink ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-8 text-center shadow-sm space-y-3">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
            <h1 className="text-lg font-bold text-[#0B1F3F] dark:text-white">{t.invalidTitle}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">{t.invalidBody}</p>
          </div>
        ) : sessionExpired ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 p-8 text-center shadow-sm space-y-4">
            <Lock className="mx-auto h-11 w-11 text-amber-600" />
            <h1 className="text-lg font-extrabold text-[#0B1F3F] dark:text-white">{t.expiredTitle}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{t.expiredBody}</p>
            <button
              type="button"
              onClick={() => void openSecureSession()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#133A72] hover:bg-[#0B1F3F] px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-4 w-4 text-[#DFA642]" />
              <span>{t.reopenBtn}</span>
            </button>
          </div>
        ) : submittedRef ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 p-8 text-center shadow-sm space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#006233] dark:text-emerald-400" />
            <h1 className="text-xl font-extrabold text-[#0B1F3F] dark:text-white">{t.doneTitle}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{t.doneBody}</p>
            <div className="rounded-lg bg-[#F0F9F4] dark:bg-emerald-950/50 border border-[#006233]/25 px-3 py-2 font-mono text-xs font-bold text-[#006233] dark:text-emerald-300">
              {t.refLabel} : {submittedRef}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.doneFoot}</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Compact Hero Security Banner */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#133A72] to-[#0B1F3F] text-white px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm border border-[#C88A1B]/30">
              <ZelligeCornerWatermark side="end" inverted />
              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#F4D37E]">
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.heroKicker}</span>
                  </div>
                  <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-snug">{t.heroTitle}</h1>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {[
                    { num: 1, label: t.step1, done: step1Done },
                    { num: 2, label: t.step2, done: step2Done },
                    { num: 3, label: t.step3, done: step3Done },
                  ].map((s) => (
                    <div
                      key={s.num}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${s.done
                          ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                          : 'bg-white/5 border-white/15 text-blue-100/80'
                        }`}
                    >
                      <span
                        className={`h-3.5 w-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${s.done ? 'bg-emerald-400 text-[#0B1F3F]' : 'bg-white/15 text-[#F4D37E]'
                          }`}
                      >
                        {s.done ? <Check className="h-2.5 w-2.5" /> : s.num}
                      </span>
                      <span>{s.label}</span>
                    </div>
                  ))}
                  <span className="hidden xl:inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 px-2.5 py-0.5 text-[10px] font-bold text-emerald-100">
                    <Lock className="h-3 w-3" /> {t.badgeAes}
                  </span>
                  <span className="hidden xl:inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/20 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    <ShieldCheck className="h-3 w-3 text-[#DFA642]" /> {t.badgeCndp}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left Form (5 cols) */}
              <form
                onSubmit={handleSubmit}
                className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-2.5 shadow-sm"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.lastName}</span>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={form.last_name}
                      onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                      placeholder="Ex : BENALI"
                      className={`${inputCls} font-semibold uppercase`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.firstName}</span>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={form.first_name}
                      onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                      placeholder="Ex : KARIM"
                      className={`${inputCls} font-semibold uppercase`}
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.fullNameAr}</span>
                  <input
                    type="text"
                    dir="rtl"
                    value={form.full_name_ar}
                    onChange={(e) => setForm({ ...form, full_name_ar: e.target.value })}
                    placeholder="مثال : بنعلي كريم"
                    className={`${inputCls} font-semibold`}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.cin}</span>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={form.cin}
                      onChange={(e) => setForm({ ...form, cin: e.target.value.toUpperCase() })}
                      placeholder="Ex : CD458912"
                      className={`${inputCls} font-mono font-bold uppercase`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.som}</span>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={form.som_number}
                      onChange={(e) => setForm({ ...form, som_number: e.target.value })}
                      placeholder="Ex : 1842930"
                      className={`${inputCls} font-mono font-bold text-[#C1272D] dark:text-rose-400`}
                    />
                  </label>
                </div>

                {duplicateInfo?.exists && (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      {duplicateInfo.reason === 'card_active'
                        ? t.dupCard(duplicateInfo.card_number)
                        : t.dupPending}
                    </span>
                  </div>
                )}

                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 block">{t.cadre}</span>
                  <CadreGradeCombobox
                    value={form.cadre}
                    valueAr={form.cadre_ar}
                    isCustom={customCadre}
                    isRTL={isRTL}
                    onSelectOption={(opt) => {
                      setCustomCadre(false);
                      setForm({ ...form, cadre: opt.label, cadre_ar: opt.ar });
                    }}
                    onSelectCustom={() => setCustomCadre(true)}
                  />
                </div>

                {customCadre && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={form.cadre}
                      onChange={(e) => setForm({ ...form, cadre: e.target.value })}
                      placeholder={t.cadreFrPh}
                      className={`${inputCls} font-semibold`}
                    />
                    <input
                      type="text"
                      dir="rtl"
                      value={form.cadre_ar}
                      onChange={(e) => setForm({ ...form, cadre_ar: e.target.value })}
                      placeholder={t.cadreArPh}
                      className={`${inputCls} font-semibold`}
                    />
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.service}</span>
                  <input
                    type="text"
                    required
                    value={form.service}
                    onChange={(e) => setForm({ ...form, service: e.target.value })}
                    placeholder={t.servicePh}
                    className={`${inputCls} font-semibold`}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.email}</span>
                    <input
                      type="email"
                      dir="ltr"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="nom@usmba.ac.ma"
                      className={inputCls}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{t.phone}</span>
                    <input
                      type="tel"
                      dir="ltr"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="06..."
                      className={inputCls}
                    />
                  </label>
                </div>

                {/* Photo Upload + Auto 35x45 Cropper + Quality Check */}
                <div className="rounded-xl border border-dashed border-[#DFA642] bg-[#FFFDF7] dark:bg-amber-950/15 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {form.photo_url ? (
                        <img
                          src={form.photo_url}
                          alt="Portrait 35x45"
                          className="w-11 aspect-[7/9] rounded border border-[#DFA642] object-cover bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-11 aspect-[7/9] rounded bg-[#0B1F3F] text-[#DFA642] text-xs font-bold flex items-center justify-center shrink-0">
                          35×45
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0B1F3F] dark:text-slate-100">{t.photoTitle}</div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.photoSub}</p>
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3 py-2 text-xs font-semibold text-white cursor-pointer shrink-0">
                      <Camera className="h-3.5 w-3.5 text-[#DFA642]" />
                      <span>{form.photo_url ? t.photoChange : t.photoPick}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) setCropFile(f);
                        }}
                      />
                    </label>
                  </div>

                  {photoQuality && (
                    <div
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border ${photoQuality.ok
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#006233] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                        }`}
                    >
                      {photoQuality.ok
                        ? t.qualityOk(photoQuality.width, photoQuality.height)
                        : `${t.qualityWarn} : ${photoQuality.warnings.join(' · ')}`}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || Boolean(duplicateInfo?.exists)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#006233] hover:bg-[#004d28] px-4 py-2.5 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  <span>{t.submitBtn}</span>
                </button>
              </form>

              {/* Right 360° Interactive Recto + Verso Stage (7 cols, equal height) */}
              <div className="lg:col-span-7 flex flex-col rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                  <div>
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0B1F3F] dark:text-[#F4D37E]">
                      {t.stageTitle(isShowingVerso)}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.stageSub}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoSpin(false);
                        setRotateY(0);
                        setTiltX(0);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer border ${!isShowingVerso
                          ? 'bg-[#133A72] text-white border-[#133A72]'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                    >
                      {t.recto}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoSpin(false);
                        setRotateY(180);
                        setTiltX(0);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer border ${isShowingVerso
                          ? 'bg-[#133A72] text-white border-[#133A72]'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                    >
                      {t.verso}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoSpin((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer border ${autoSpin
                          ? 'bg-[#006233] text-white border-[#006233]'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                    >
                      {autoSpin ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      <span>360°</span>
                    </button>
                  </div>
                </div>

                {/* 3D Perspective Stage (Responsive Mobile Scaling) */}
                <div
                  ref={stageRef}
                  dir="ltr"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onMouseMove={(e) => {
                    if (dragRef.current.active || autoSpin) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const py = (e.clientY - rect.top) / rect.height - 0.5;
                    setTiltX(-py * 10);
                  }}
                  onMouseLeave={() => setTiltX(0)}
                  className="relative flex-1 flex flex-col items-center justify-center px-4 py-6 bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 dark:from-[#081222] dark:via-[#0B172B] dark:to-[#081222] select-none cursor-grab active:cursor-grabbing overflow-hidden"
                  style={{ perspective: '1300px' }}
                >
                  <div
                    className="relative flex justify-center w-full"
                    style={{ height: `${Math.round(300 * cardScale)}px` }}
                  >
                    <div
                      className="relative shrink-0"
                      style={{
                        width: '476px',
                        height: '300px',
                        transformOrigin: 'top center',
                        transform: `scale(${cardScale})`,
                      }}
                    >
                      <div
                        className="relative w-full h-full"
                        style={{
                          transformStyle: 'preserve-3d',
                          transform: `rotateX(${tiltX}deg) rotateY(${rotateY}deg)`,
                          transition: dragRef.current.active || autoSpin ? 'none' : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      >
                        <div
                          className="absolute inset-0"
                          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                        >
                          <OfficialStaffCardRecto staff={previewCard} size="display" />
                        </div>

                        <div
                          className="absolute inset-0"
                          style={{
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                          }}
                        >
                          <OfficialStaffCardVerso staff={previewCard} size="display" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive 360° Rotation Slider */}
                  <div className="mt-6 w-full max-w-md flex items-center gap-3">
                    <RotateCw className="h-4 w-4 text-[#133A72] dark:text-[#DFA642] shrink-0" />
                    <input
                      type="range"
                      aria-label="Rotation 360 degrés de la carte"
                      min={0}
                      max={360}
                      value={Math.round(normalizedAngle)}
                      onChange={(e) => {
                        setAutoSpin(false);
                        setRotateY(Number(e.target.value));
                      }}
                      className="w-full accent-[#133A72] cursor-pointer"
                    />
                    <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 w-10 text-right">
                      {Math.round(normalizedAngle)}°
                    </span>
                  </div>
                </div>

                {/* Security Footer Strip */}
                <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{t.footTip}</span>
                  <span className="font-semibold text-[#006233] dark:text-emerald-400">{t.footSec}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {cropFile && (
          <PhotoCropperModal
            file={cropFile}
            onCancel={() => setCropFile(null)}
            onApply={async (croppedFile) => {
              setCropFile(null);
              const dataUri = await fileToDataUrl(croppedFile);
              setForm((prev) => ({ ...prev, photo_url: dataUri }));
              const report = await analyzePortraitQuality(dataUri, isRTL);
              setPhotoQuality(report);
              if (report.ok) {
                toast.success(isRTL ? 'تم تأطير الصورة 35×45 ملم بجودة ممتازة.' : 'Photo 35×45 mm recadrée — qualité PVC optimale.');
              } else {
                toast.warning(report.warnings[0]);
              }
            }}
          />
        )}
      </main>

      <footer className="mt-auto">
        <ZelligeFrieze height={5} />
        <div className="zellige-footer-backdrop text-slate-200 py-3 px-4 text-center text-[11px]">
          <span className="font-bold text-[#F4D37E]">ENCG Fès · USMBA</span>
          <span className="mx-2 opacity-60">·</span>
          <span>{t.doneFoot}</span>
        </div>
      </footer>
    </div>
  );
}
