import '../public-portal.css'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  FileUp,
  Fingerprint,
  Loader2,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import api from '@shared/lib/api'
import { normalizeLocale } from '@shared/lib/locale'
import { cn } from '@shared/lib/utils'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '../components/FassiZelligeMotifs'

interface VerificationPayload {
  is_valid: boolean
  message: string
  data?: Record<string, any>
}

const COPY = {
  fr: {
    back: 'Retour au portail ENCG Fès',
    kicker: 'Registre Officiel · USMBA Fès',
    title: 'Vérification d’authenticité des actes et documents',
    subtitle:
      'Saisissez l’identifiant numérique figurant sur le document (ou scannez le QR Code) ou déposez le fichier PDF officiel afin de contrôler son authenticité auprès du registre de l’ENCG Fès.',
    tabCode: 'Par identifiant / Code QR',
    tabPdf: 'Par fichier PDF (SHA-256)',
    codeLabel: 'Identifiant numérique ou code de suivi',
    codePlaceholder: 'Ex. DOC-ENCG-2026-..., CONV-..., EDT-...',
    pdfLabel: 'Déposer le document PDF officiel (max. 10 Mo)',
    pdfSelected: 'Fichier sélectionné',
    verifyBtn: 'Vérifier l’authenticité',
    verifying: 'Contrôle en cours…',
    validTitle: 'Document authentique et certifié ENCG Fès',
    invalidTitle: 'Document non reconnu ou invalide',
    fieldType: 'Type d’acte',
    fieldId: 'Identifiant numérique',
    fieldHolder: 'Titulaire / Bénéficiaire',
    fieldStatus: 'Statut registre',
    fieldDate: 'Date d’émission',
    fieldHash: 'Empreinte SHA-256',
    cndp: 'Conformément à la loi 09-08 (CNDP), seules les informations strictement nécessaires à la vérification d’authenticité sont affichées.',
    emptyErr: 'Veuillez saisir un code de vérification ou sélectionner un fichier PDF.',
    helpTitle: 'Besoin de confirmer un diplôme antérieur ?',
    helpBody:
      'Pour les diplômes émis avant la numérisation du registre, contactez le Service de la Scolarité : communication.encg@usmba.ac.ma · 0535 62 29 32.',
  },
  en: {
    back: 'Back to ENCG Fes Portal',
    kicker: 'Official Registry · USMBA Fes',
    title: 'Official Document & QR Authenticity Verification',
    subtitle:
      'Enter the digital identifier printed on the certificate (or scanned from its QR code), or upload the official PDF file to verify cryptographic authenticity against the ENCG Fes registry.',
    tabCode: 'By Identifier / QR Code',
    tabPdf: 'By PDF File (SHA-256)',
    codeLabel: 'Digital identifier or verification token',
    codePlaceholder: 'e.g. DOC-ENCG-2026-..., CONV-..., EDT-...',
    pdfLabel: 'Upload official PDF document (max. 10 MB)',
    pdfSelected: 'Selected file',
    verifyBtn: 'Verify authenticity',
    verifying: 'Verifying…',
    validTitle: 'Authentic ENCG Fes Certified Record',
    invalidTitle: 'Unrecognized or Invalid Record',
    fieldType: 'Document type',
    fieldId: 'Digital identifier',
    fieldHolder: 'Holder / Recipient',
    fieldStatus: 'Registry status',
    fieldDate: 'Issued on',
    fieldHash: 'SHA-256 fingerprint',
    cndp: 'In compliance with Moroccan Law 09-08 (CNDP), only minimal data required to confirm authenticity is displayed.',
    emptyErr: 'Please enter a verification code or select a PDF file.',
    helpTitle: 'Need to verify an archive diploma?',
    helpBody:
      'For legacy diplomas issued before digital registry enrollment, contact the Registrar’s Office at communication.encg@usmba.ac.ma · +212 535 62 29 32.',
  },
  ar: {
    back: 'العودة إلى بوابة ENCG فاس',
    kicker: 'السجل الرسمي · جامعة USMBA فاس',
    title: 'التحقق الإلكتروني من صحة الوثائق والشواهد الرسمية',
    subtitle:
      'أدخل المعرّف الرقمي الموجود على الوثيقة (أو رمز QR) أو قم بتحميل ملف PDF الرسمي للتأكد من صحته ومطابقته لسجل المدرسة الوطنية للتجارة والتسيير بفاس.',
    tabCode: 'بالمعرّف الرقمي / رمز QR',
    tabPdf: 'بملف PDF (بصمة SHA-256)',
    codeLabel: 'المعرّف الرقمي أو رمز التحقق',
    codePlaceholder: 'مثال: DOC-ENCG-2026-... أو CONV-...',
    pdfLabel: 'إيداع ملف PDF الرسمي (10 ميغابايت كحد أقصى)',
    pdfSelected: 'الملف المختار',
    verifyBtn: 'التحقق من صحة الوثيقة',
    verifying: 'جارٍ التحقق…',
    validTitle: 'وثيقة رسمية أصلية ومصادق عليها من ENCG فاس',
    invalidTitle: 'وثيقة غير معروفة أو غير صالحة',
    fieldType: 'نوع الوثيقة',
    fieldId: 'المعرّف الرقمي',
    fieldHolder: 'صاحب الوثيقة',
    fieldStatus: 'حالة السجل',
    fieldDate: 'تاريخ الإصدار',
    fieldHash: 'البصمة الرقمية SHA-256',
    cndp: 'طبقاً للقانون 09-08 (CNDP)، تقتصر المعلومات المعروضة على البيانات الضرورية للتحقق من صحة الوثيقة فقط.',
    emptyErr: 'يرجى إدخال رمز التحقق أو اختيار ملف PDF.',
    helpTitle: 'هل تود التحقق من دبلوم قديم؟',
    helpBody:
      'بالنسبة للشواهد الصادرة قبل رقمنة السجل، يرجى التواصل مع مصلحة الشؤون الطلابية: communication.encg@usmba.ac.ma · 0535 62 29 32.',
  },
}

export default function PublicQrVerifyPage() {
  const { code: routeCode } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { i18n } = useTranslation()
  const lang = normalizeLocale(i18n.resolvedLanguage || i18n.language)
  const isRTL = lang === 'ar'
  const copy = COPY[lang]

  const [mode, setMode] = useState<'code' | 'pdf'>('code')
  const [codeInput, setCodeInput] = useState(routeCode || '')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<VerificationPayload | null>(null)
  const [formError, setFormError] = useState('')

  const runVerification = useCallback(
    async (targetCode: string, targetFile: File | null) => {
      const cleaned = targetCode.trim()
      if (!cleaned && !targetFile) {
        setFormError(copy.emptyErr)
        return
      }
      setLoading(true)
      setFormError('')
      setResult(null)

      try {
        let response
        if (targetFile) {
          const fd = new FormData()
          if (cleaned) fd.append('code', cleaned)
          fd.append('pdf_file', targetFile)
          response = await api.post('/documents/universal-verify', fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
            suppressToast: true,
          } as any)
        } else {
          const som = searchParams.get('som') || undefined
          const sig = searchParams.get('sig') || undefined
          response = await api.post(
            '/documents/universal-verify',
            { code: cleaned, ...(som ? { som } : {}), ...(sig ? { sig } : {}) },
            { suppressToast: true } as any
          )
        }

        const payload = response.data
        setResult({
          is_valid: Boolean(payload?.is_valid ?? payload?.success),
          message: payload?.data?.message || payload?.message || copy.validTitle,
          data: payload?.data,
        })
      } catch (err: any) {
        const resData = err?.response?.data
        setResult({
          is_valid: false,
          message: resData?.message || copy.invalidTitle,
          data: resData?.data,
        })
      } finally {
        setLoading(false)
      }
    },
    [copy.emptyErr, copy.invalidTitle, copy.validTitle, searchParams]
  )

  useEffect(() => {
    if (routeCode && routeCode.trim()) {
      setCodeInput(routeCode)
      setMode('code')
      void runVerification(routeCode, null)
    }
  }, [routeCode, runVerification])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (mode === 'code') {
      const cleaned = codeInput.trim()
      if (cleaned && cleaned !== routeCode) {
        navigate(`/verify/${encodeURIComponent(cleaned)}`, { replace: true })
      }
      void runVerification(cleaned, null)
    } else {
      void runVerification(codeInput, pdfFile)
    }
  }

  const record = result?.data
  const holderName =
    record?.student_name ||
    record?.professor_name ||
    record?.holder_name ||
    record?.club_name ||
    record?.module_name ||
    null

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="public-portal min-h-screen flex flex-col">
      {/* Top Institutional Strip */}
      <header className="bg-[#0B1F3F] text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
          >
            <ArrowLeft className={cn('h-4 w-4 text-[#DFA642]', isRTL && 'rotate-180')} />
            <span>{copy.back}</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#DFA642]">
            <KhatamStar size={10} />
            <span>ENCG Fès · USMBA</span>
          </span>
        </div>
        <ZelligeFrieze height={5} />
      </header>

      <main className="relative flex-1 py-10 sm:py-14 px-4 sm:px-6">
        <ZelligeCornerWatermark side="end" />

        <div className="relative z-10 mx-auto max-w-3xl space-y-6">
          {/* Header Block */}
          <div className="text-center space-y-3">
            <p className="portal-kicker justify-center">{copy.kicker}</p>
            <h1 className="portal-serif text-2xl sm:text-4xl font-semibold text-[var(--portal-ink)] leading-tight">
              {copy.title}
            </h1>
            <p className="mx-auto max-w-2xl text-sm sm:text-base leading-6 text-[var(--portal-ink-muted)]">
              {copy.subtitle}
            </p>
          </div>

          {/* Main Verification Card */}
          <section className="portal-surface">
            <ZelligeFrieze height={4} />
            <div className="p-6 sm:p-8 space-y-6">
              {/* Mode Tabs */}
              <div className="flex justify-center">
                <div className="portal-tabs !flex flex-col sm:flex-row w-full sm:w-auto" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'code'}
                    onClick={() => {
                      setMode('code')
                      setFormError('')
                    }}
                    className="inline-flex items-center justify-center gap-2 !px-4 !text-xs sm:!text-[13px]"
                  >
                    <QrCode className="h-4 w-4 shrink-0" />
                    <span>{copy.tabCode}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'pdf'}
                    onClick={() => {
                      setMode('pdf')
                      setFormError('')
                    }}
                    className="inline-flex items-center justify-center gap-2 !px-4 !text-xs sm:!text-[13px]"
                  >
                    <Fingerprint className="h-4 w-4 shrink-0" />
                    <span>{copy.tabPdf}</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'code' ? (
                  <div>
                    <label
                      htmlFor="verify-code-input"
                      className="mb-1.5 block text-sm font-medium text-[var(--portal-ink)]"
                    >
                      {copy.codeLabel}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        id="verify-code-input"
                        name="verification_code"
                        type="text"
                        dir="ltr"
                        autoComplete="off"
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        placeholder={copy.codePlaceholder}
                        className="portal-input font-mono flex-1"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="portal-action portal-action-primary shrink-0 !px-6 disabled:opacity-60"
                      >
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Search className="h-4 w-4" />
                        )}
                        <span>{loading ? copy.verifying : copy.verifyBtn}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <label
                      htmlFor="verify-pdf-file"
                      className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--portal-line-strong)] bg-[var(--portal-tint)]/60 p-6 text-center cursor-pointer hover:border-[var(--portal-navy)] transition-colors"
                    >
                      <FileUp className="h-7 w-7 text-[var(--portal-navy)] dark:text-[#DFA642]" />
                      <span className="text-sm font-semibold text-[var(--portal-ink)]">
                        {copy.pdfLabel}
                      </span>
                      {pdfFile && (
                        <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                          <FileCheck2 className="h-3.5 w-3.5" />
                          {copy.pdfSelected}: {pdfFile.name}
                        </span>
                      )}
                      <input
                        id="verify-pdf-file"
                        type="file"
                        accept="application/pdf"
                        className="sr-only"
                        onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={loading || !pdfFile}
                      className="portal-action portal-action-primary w-full disabled:opacity-60"
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" />
                      )}
                      <span>{loading ? copy.verifying : copy.verifyBtn}</span>
                    </button>
                  </div>
                )}

                {formError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {formError}
                  </p>
                )}
              </form>

              {/* Live Verification Result */}
              {result && (
                <div
                  role="status"
                  className={cn(
                    'rounded-xl border p-5 sm:p-6 space-y-4',
                    result.is_valid
                      ? 'border-emerald-300 bg-emerald-50/75 dark:border-emerald-800/70 dark:bg-emerald-950/35'
                      : 'border-red-300 bg-red-50/75 dark:border-red-900/70 dark:bg-red-950/35'
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    {result.is_valid ? (
                      <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700 dark:text-emerald-400 mt-0.5" />
                    ) : (
                      <XCircle className="h-6 w-6 shrink-0 text-[#A31F24] dark:text-red-400 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <h2
                        className={cn(
                          'portal-serif text-lg font-semibold',
                          result.is_valid
                            ? 'text-emerald-950 dark:text-emerald-200'
                            : 'text-[#89191d] dark:text-red-200'
                        )}
                      >
                        {result.is_valid ? copy.validTitle : copy.invalidTitle}
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--portal-ink-muted)]">
                        {result.message}
                      </p>
                    </div>
                  </div>

                  {result.is_valid && record && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-emerald-200/80 dark:border-emerald-800/50 pt-4 text-xs">
                      {(record.document_type || record.type) && (
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                            {copy.fieldType}
                          </dt>
                          <dd className="mt-0.5 font-semibold text-[var(--portal-ink)]">
                            {record.document_type || record.type}
                          </dd>
                        </div>
                      )}
                      {(record.digital_identifier || record.tracking_code || codeInput) && (
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                            {copy.fieldId}
                          </dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[var(--portal-ink)]" dir="ltr">
                            {record.digital_identifier || record.tracking_code || codeInput}
                          </dd>
                        </div>
                      )}
                      {holderName && (
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                            {copy.fieldHolder}
                          </dt>
                          <dd className="mt-0.5 font-semibold text-[var(--portal-ink)]">
                            {holderName}
                          </dd>
                        </div>
                      )}
                      {record.status && (
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                            {copy.fieldStatus}
                          </dt>
                          <dd className="mt-0.5 font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                            {record.status}
                          </dd>
                        </div>
                      )}
                      {(record.issued_at || record.created_at) && (
                        <div>
                          <dt className="font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                            {copy.fieldDate}
                          </dt>
                          <dd className="mt-0.5 font-mono text-[var(--portal-ink)]" dir="ltr">
                            {String(record.issued_at || record.created_at).slice(0, 10)}
                          </dd>
                        </div>
                      )}
                      {record.file_sha256 && (
                        <div className="sm:col-span-2">
                          <dt className="font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                            {copy.fieldHash}
                          </dt>
                          <dd
                            className="mt-0.5 font-mono text-[11px] break-all text-[var(--portal-ink-muted)]"
                            dir="ltr"
                          >
                            {record.file_sha256}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>
              )}

              {/* CNDP & Archival Help Notice */}
              <div className="rounded-lg border border-[var(--portal-line)] bg-[var(--portal-tint)] p-4 flex items-start gap-3 text-xs leading-5 text-[var(--portal-ink-muted)]">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--portal-navy)] dark:text-[#DFA642] mt-0.5" />
                <div className="space-y-1">
                  <p>{copy.cndp}</p>
                  <p className="font-medium text-[var(--portal-ink)]">
                    {copy.helpTitle}{' '}
                    <span className="font-normal text-[var(--portal-ink-muted)]">
                      {copy.helpBody}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
