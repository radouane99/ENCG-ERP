import { toast } from 'sonner'
import api from './api'
import { isNativeMobileApp, saveAndOpenBlobInNativeApk } from './mobileAuth'

export type AttestationPdfType = 'scolarite' | 'inscription' | 'recepisse'

export type CustomAttestationPayload = {
  name: string
  cne: string
  cin?: string
  filiere?: string
  group?: string
  type?: AttestationPdfType
  student_id?: string
}

export type OrdreDeServicePayload = {
  professor_id?: string
  department_id?: number
}

/** Secure URL — department id only, no PII in query string. */
export function departmentArreteNominationPdfUrl(departmentId: number): string {
  return `/api/v1/admin/departments/${departmentId}/arrete-nomination-pdf`
}

export function openDepartmentArreteNominationPdf(departmentId: number): void {
  openAuthenticatedUrl(departmentArreteNominationPdfUrl(departmentId))
}

/** Secure URL — professor id only, no PII in query string. */
export function professorOrdreDeServicePdfUrl(professorId: string | number): string {
  return `/api/v1/admin/professors/${professorId}/ordre-de-service-pdf`
}

/** Ordre de Service for the logged-in professor (no id in URL). */
export function myOrdreDeServicePdfUrl(): string {
  return '/api/v1/me/ordre-de-service-pdf'
}

export function openProfessorOrdreDeServicePdf(professorId: string | number): void {
  openAuthenticatedUrl(professorOrdreDeServicePdfUrl(professorId))
}

export function openMyOrdreDeServicePdf(): void {
  openAuthenticatedUrl(myOrdreDeServicePdfUrl())
}

/** Helper to create an instant tab with an institutional loader, bypassing popup blockers */
function createPendingPdfWindow(): Window | null {
  if (isNativeMobileApp()) return null
  try {
    const win = window.open('about:blank', '_blank')
    if (win) {
      win.document.write(`
        <!DOCTYPE html>
        <html lang="fr">
        <head>
          <meta charset="UTF-8">
          <title>Chargement du Document Officiel...</title>
          <style>
            body {
              margin: 0;
              background-color: #0b132b;
              color: #f8fafc;
              font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
            }
            .card {
              background: rgba(255, 255, 255, 0.04);
              border: 1px solid rgba(255, 255, 255, 0.1);
              border-radius: 16px;
              padding: 32px 40px;
              text-align: center;
              max-width: 440px;
              box-shadow: 0 20px 40px rgba(0,0,0,0.5);
            }
            .spinner {
              width: 42px;
              height: 42px;
              border: 3.5px solid rgba(255,255,255,0.15);
              border-top-color: #38bdf8;
              border-radius: 50%;
              animation: spin 0.8s linear infinite;
              margin: 0 auto 20px auto;
            }
            @keyframes spin { to { transform: rotate(360deg); } }
            h2 { margin: 0 0 8px 0; font-size: 17px; font-weight: 700; letter-spacing: 0.3px; color: #ffffff; }
            p { margin: 0; font-size: 13px; color: #94a3b8; line-height: 1.5; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="spinner"></div>
            <h2>Génération du Document Officiel...</h2>
            <p>École Nationale de Commerce et de Gestion de Fès<br><span style="color:#38bdf8;font-size:12px;">Chargement du PDF sécurisé...</span></p>
          </div>
        </body>
        </html>
      `)
    }
    return win
  } catch {
    return null
  }
}

/**
 * Short-lived in-memory cache of fetched PDF blobs (per session).
 * Avoids re-downloading the same document when the user clicks Preview then Download.
 */
const PDF_BLOB_CACHE_TTL_MS = 60_000
const PDF_BLOB_CACHE_MAX = 12
const pdfBlobCache = new Map<string, { blob: Blob; filename: string; at: number }>()

function getCachedPdfBlob(key: string): { blob: Blob; filename: string } | null {
  const entry = pdfBlobCache.get(key)
  if (!entry) return null
  if (Date.now() - entry.at > PDF_BLOB_CACHE_TTL_MS) {
    pdfBlobCache.delete(key)
    return null
  }
  return entry
}

function setCachedPdfBlob(key: string, blob: Blob, filename: string): void {
  if (pdfBlobCache.size >= PDF_BLOB_CACHE_MAX) {
    const oldestKey = pdfBlobCache.keys().next().value
    if (oldestKey !== undefined) pdfBlobCache.delete(oldestKey)
  }
  pdfBlobCache.set(key, { blob, filename, at: Date.now() })
}

/** Clear cached PDF blobs (e.g. after a document is regenerated or status changes). */
export function clearPdfBlobCache(): void {
  pdfBlobCache.clear()
}

/** Safely present or download a generated PDF blob */
function presentPdfBlob(blobData: any, targetWindow: Window | null, fallbackFilename = 'document_officiel_encg.pdf'): void {
  const blob = blobData instanceof Blob ? blobData : new Blob([blobData], { type: 'application/pdf' })
  if (isNativeMobileApp()) {
    void saveAndOpenBlobInNativeApk(blob, fallbackFilename)
    return
  }
  const objectUrl = URL.createObjectURL(blob)

  if (targetWindow && !targetWindow.closed) {
    targetWindow.location.href = objectUrl
  } else {
    // If popup was blocked or window closed, trigger direct download/open fallback
    const link = document.createElement('a')
    link.href = objectUrl
    link.target = '_blank'
    link.download = fallbackFilename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 120_000)
}

/** Department head ordre de service — department_id sent in POST body, not URL. */
export async function openDepartmentOrdreDeServicePdf(departmentId: number): Promise<void> {
  const targetWindow = createPendingPdfWindow()
  try {
    const response = await api.post('/v1/admin/professor-assignments/ordre-de-service-pdf', {
      department_id: departmentId,
    }, {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
    })
    presentPdfBlob(response.data, targetWindow, `Ordre_Service_Dept_${departmentId}.pdf`)
  } catch (err) {
    if (targetWindow && !targetWindow.closed) {
      targetWindow.close()
    }
    throw err
  }
}

/** Secure URL — student id only, no PII in query string. */
export function studentAttestationPdfUrl(
  studentId: string | number,
  type: AttestationPdfType = 'scolarite',
  extra?: Record<string, string | number | boolean>,
): string {
  const params = new URLSearchParams({ type })
  if (extra) {
    Object.entries(extra).forEach(([key, value]) => params.set(key, String(value)))
  }
  return `/api/v1/admin/students/${studentId}/attestation-pdf?${params.toString()}`
}

/** Same-origin PDFs use the HttpOnly auth cookie — never put the Sanctum token in the URL. */
export function withAuthQuery(url: string): string {
  return url || ''
}

export function protectedDocumentUrl(url: string | undefined | null): string {
  return url || ''
}

function extractFilenameFromHeaders(headers: any, fallbackUrl: string): string {
  const disposition = String(headers?.['content-disposition'] || headers?.['Content-Disposition'] || '')
  const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(disposition)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return utf8Match[1].trim()
    }
  }
  const plainMatch = /filename="?([^";\n]+)"?/i.exec(disposition)
  if (plainMatch?.[1]) return plainMatch[1].trim()

  const cleanPath = fallbackUrl.split('?')[0].split('/').filter(Boolean)
  const slug = cleanPath.slice(-2).join('_').replace(/[^a-zA-Z0-9._-]/g, '_') || 'Document_ENCG'
  return slug.endsWith('.pdf') ? slug : `${slug}.pdf`
}

export function openAuthenticatedUrl(url: string): void {
  if (!url) return

  const isApiUrl = url.startsWith('/api/') || url.startsWith('/api')
  if (isApiUrl) {
    const normalizedPath = url.slice(4) || '/'

    if (isNativeMobileApp()) {
      const toastId = toast.loading('Téléchargement du document PDF...')
      void api
        .get(normalizedPath, {
          responseType: 'blob',
          headers: { Accept: 'application/pdf, application/octet-stream, */*' },
        })
        .then(async (response) => {
          const mime = String(response.headers?.['content-type'] || response.data?.type || 'application/pdf')
          const blob = response.data instanceof Blob ? response.data : new Blob([response.data], { type: mime })
          const filename = extractFilenameFromHeaders(response.headers, url)
          const ok = await saveAndOpenBlobInNativeApk(blob, filename)
          toast.dismiss(toastId)
          if (!ok) {
            toast.error('Impossible d’enregistrer le document sur l’appareil.')
          }
        })
        .catch(() => {
          toast.dismiss(toastId)
          toast.error('Impossible de télécharger le PDF. Vérifiez votre connexion.')
        })
      return
    }

    const cacheable = !/[?&]refresh=/.test(url)
    const cached = cacheable ? getCachedPdfBlob(normalizedPath) : null
    if (cached) {
      presentPdfBlob(cached.blob, window.open('', '_blank'), cached.filename)
      return
    }

    const targetWindow = createPendingPdfWindow()
    void api
      .get(normalizedPath, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf, application/octet-stream, */*' },
      })
      .then((response) => {
        const filename = extractFilenameFromHeaders(response.headers, url)
        const mime = String(response.headers?.['content-type'] || '')
        if (cacheable && response.data instanceof Blob && mime.includes('pdf')) {
          setCachedPdfBlob(normalizedPath, response.data, filename)
        }
        presentPdfBlob(response.data, targetWindow, filename)
      })
      .catch(async (err: any) => {
        if (targetWindow && !targetWindow.closed) {
          targetWindow.close()
        }
        let message = 'Impossible d’ouvrir le document PDF.'
        try {
          if (err?.response?.data instanceof Blob) {
            const text = await err.response.data.text()
            const parsed = JSON.parse(text)
            if (parsed?.message) message = parsed.message
          } else if (err?.response?.data?.message) {
            message = err.response.data.message
          }
        } catch {
          // keep default message
        }
        toast.error(message)
      })
    return
  }

  window.open(url, '_blank', 'noopener,noreferrer')
}

export function openStudentAttestationPdf(
  studentId: string | number,
  type: AttestationPdfType = 'scolarite',
  extra?: Record<string, string | number | boolean>,
): void {
  openAuthenticatedUrl(studentAttestationPdfUrl(studentId, type, extra))
}

/** Secure URL — exam id only, no PII in query string. */
export function examEmargementPdfUrl(examId: string | number): string {
  return `/api/v1/admin/exams/${examId}/emargement-pdf`
}

/** Secure URL — group id only, no PII in query string. */
export function groupEmargementPdfUrl(groupId: string | number): string {
  return `/api/v1/admin/groups/${groupId}/emargement-pdf`
}

async function openPdfBlob(apiPath: string, fallbackFilename?: string): Promise<void> {
  const targetWindow = createPendingPdfWindow()
  try {
    const response = await api.get(apiPath.replace(/^\/api/, ''), {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
    })
    presentPdfBlob(response.data, targetWindow, fallbackFilename)
  } catch (err) {
    if (targetWindow && !targetWindow.closed) {
      targetWindow.close()
    }
    throw err
  }
}

/** Open émargement PDF via authenticated blob — address bar shows blob:, not API params. */
export async function openExamEmargementPdf(examId: string | number): Promise<void> {
  await openPdfBlob(examEmargementPdfUrl(examId), `Liste_Emargement_Examen_${examId}.pdf`)
}

export async function openGroupEmargementPdf(groupId: string | number): Promise<void> {
  await openPdfBlob(groupEmargementPdfUrl(groupId), `Liste_Emargement_Groupe_${groupId}.pdf`)
}

/** Secure URL — exam id only. */
export function examDoorSignPdfUrl(examId: string | number): string {
  return `/api/v1/admin/exams/${examId}/door-sign-pdf`
}

export async function openExamDoorSignPdf(examId: string | number): Promise<void> {
  await openPdfBlob(examDoorSignPdfUrl(examId), `Affiche_Porte_Examen_${examId}.pdf`)
}

/** Preview / custom attestation — sensitive fields sent in POST body, not URL. */
export async function openCustomAttestationPdf(payload: CustomAttestationPayload): Promise<void> {
  const targetWindow = createPendingPdfWindow()
  try {
    const response = await api.post('/v1/enrollments/attestation-pdf', payload, {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
    })
    presentPdfBlob(response.data, targetWindow, 'Attestation_Officielle.pdf')
  } catch (err) {
    if (targetWindow && !targetWindow.closed) {
      targetWindow.close()
    }
    throw err
  }
}

/** Download an authenticated RFC 5545 .ics calendar file (with 1h VALARM reminders). */
export async function downloadCalendarIcs(
  apiPath: string,
  fallbackFilename: string,
  params?: Record<string, string | number | undefined>,
): Promise<void> {
  const toastId = toast.loading('Préparation de l’agenda calendrier (.ics)...')
  try {
    const cleanParams: Record<string, string | number> = {}
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          cleanParams[key] = value
        }
      })
    }

    const response = await api.get(apiPath.replace(/^\/api/, ''), {
      params: Object.keys(cleanParams).length > 0 ? cleanParams : undefined,
      responseType: 'blob',
      headers: { Accept: 'text/calendar, */*' },
    })

    const filename = extractFilenameFromHeaders(response.headers, fallbackFilename) || fallbackFilename
    const blob = new Blob([response.data], { type: 'text/calendar;charset=utf-8' })
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = filename.endsWith('.ics') ? filename : `${filename}.ics`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000)

    toast.success(`Agenda téléchargé : ${link.download}`, { id: toastId })
  } catch (err: any) {
    let message = 'Impossible d’exporter le calendrier (.ics).'
    try {
      if (err?.response?.data instanceof Blob) {
        const text = await err.response.data.text()
        const parsed = JSON.parse(text)
        if (parsed?.message) message = parsed.message
      } else if (err?.response?.data?.message) {
        message = err.response.data.message
      }
    } catch {
      // keep default message
    }
    toast.error(message, { id: toastId })
  }
}
