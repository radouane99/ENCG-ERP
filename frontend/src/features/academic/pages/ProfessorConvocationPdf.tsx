import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Download, Loader2, Printer, RefreshCw, AlertCircle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import api from '@shared/lib/api'
import { useAuthStore } from '@stores/authStore'
import { ACADEMIC_ROLES, userCanAccessRoles } from '@shared/lib/routeAccess'

export default function ProfessorConvocationPdf() {
  const { id } = useParams()
  const user = useAuthStore((s) => s.user)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const canManage = userCanAccessRoles(user?.roles, ACADEMIC_ROLES)
  const backTo = canManage ? '/admin/convocations' : '/professor/proctoring'
  const endpoint = canManage
    ? `/exam-planning/surveillant/${id}/preview`
    : `/professor/surveillances/${id}/pdf`

  useEffect(() => {
    if (!id) {
      setError('Identifiant de convocation de surveillance manquant.')
      setIsLoading(false)
      return
    }

    let objectUrl: string | null = null
    let cancelled = false

    const loadPdf = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const response = await api.get(endpoint, {
          responseType: 'blob',
          suppressToast: true,
        } as any)
        if (cancelled) return
        const blob = new Blob([response.data], { type: 'application/pdf' })
        objectUrl = URL.createObjectURL(blob)
        setPdfUrl(objectUrl)
      } catch (err: any) {
        if (cancelled) return
        const status = err?.response?.status
        if (status === 403) {
          setError("Accès refusé : vous n'êtes pas autorisé(e) à consulter cette convocation.")
        } else if (status === 404) {
          setError('Convocation de surveillance introuvable.')
        } else {
          setError('Impossible de charger la convocation PDF officielle. Veuillez réessayer.')
        }
        setPdfUrl(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadPdf()

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, endpoint, attempt])

  const handlePrint = () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus()
      iframeRef.current.contentWindow.print()
    } else if (pdfUrl) {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const handleDownload = () => {
    if (!pdfUrl) return
    const link = document.createElement('a')
    link.href = pdfUrl
    link.download = `Convocation_Surveillance_${id}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  return (
    <div className="min-h-screen bg-muted/30 p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-sm">
          <Link
            to={backTo}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Link>

          <h1 className="text-sm md:text-base font-bold text-foreground">
            Convocation officielle de surveillance
          </h1>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!pdfUrl || isLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Télécharger
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!pdfUrl || isLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3F] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#152f59] disabled:opacity-50 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Imprimer
            </button>
          </div>
        </div>

        {isLoading && (
          <div className="flex h-[75vh] flex-col items-center justify-center gap-3 rounded-xl border bg-card">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium text-muted-foreground">
              Chargement de la convocation officielle PDF…
            </p>
          </div>
        )}

        {!isLoading && error && (
          <div
            role="alert"
            className="flex flex-col items-center justify-center gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-10 text-center"
          >
            <AlertCircle className="h-10 w-10 text-destructive" />
            <p className="max-w-md text-sm font-semibold text-destructive">{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((prev) => prev + 1)}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </button>
          </div>
        )}

        {!isLoading && !error && pdfUrl && (
          <iframe
            ref={iframeRef}
            title="Convocation Surveillance PDF"
            src={pdfUrl}
            className="h-[82vh] w-full rounded-xl border bg-white shadow-sm"
          />
        )}
      </div>
    </div>
  )
}
