import { toast } from 'sonner'
import api from './api'

export interface ExportJobState {
  id: string
  type: string
  status: 'queued' | 'running' | 'completed' | 'failed'
  progress: number
  total: number
  percent: number
  file_name: string | null
  error: string | null
  download_url: string | null
  created_at: string | null
  completed_at: string | null
}

export interface RunAsyncExportOptions {
  /** API path (without /api prefix), e.g. '/admin/students/bulk-export-zip' */
  endpoint: string
  /** Query parameters forwarded to the endpoint (async=1 is added automatically) */
  params?: Record<string, string | number | boolean | undefined | null>
  /** Human-readable label shown in the progress toast */
  label: string
  /** Fallback filename if the server does not return one */
  fallbackFilename?: string
  /** Polling interval in milliseconds (default 1500ms) */
  pollIntervalMs?: number
  /** Maximum wait before stopping polling (default 10 min) */
  timeoutMs?: number
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000)
}

/**
 * Starts a heavy bulk export in the background (?async=1), tracks progress
 * via /export-jobs/{uuid} with a live Sonner toast, and automatically triggers
 * the ZIP download once completed — preventing HTTP timeouts on large cohorts.
 */
export async function runAsyncExportJob(options: RunAsyncExportOptions): Promise<ExportJobState | null> {
  const {
    endpoint,
    params = {},
    label,
    fallbackFilename = 'Export_ENCG.zip',
    pollIntervalMs = 1500,
    timeoutMs = 10 * 60 * 1000,
  } = options

  const toastId = toast.loading(`${label} — mise en file d'attente...`)

  try {
    const cleanParams: Record<string, string | number | boolean> = { async: 1 }
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        cleanParams[key] = value
      }
    })

    const startRes = await api.get(endpoint, { params: cleanParams })
    const job: ExportJobState | undefined = startRes.data?.data
    window.dispatchEvent(new Event('encg:export-jobs-changed'))

    if (!job?.id) {
      toast.dismiss(toastId)
      toast.error('Impossible de démarrer l\'export en arrière-plan.')
      return null
    }

    const startedAt = Date.now()

    while (Date.now() - startedAt < timeoutMs) {
      const statusRes = await api.get(`/export-jobs/${job.id}`)
      const current: ExportJobState | undefined = statusRes.data?.data

      if (!current) {
        throw new Error('Statut de l\'export introuvable.')
      }

      if (current.status === 'completed') {
        window.dispatchEvent(new Event('encg:export-jobs-changed'))
        toast.loading(`${label} — téléchargement de l'archive...`, { id: toastId })
        const dlRes = await api.get(`/export-jobs/${current.id}/download`, {
          responseType: 'blob',
          headers: { Accept: 'application/zip, application/octet-stream' },
        })
        const blob = dlRes.data instanceof Blob
          ? dlRes.data
          : new Blob([dlRes.data], { type: 'application/zip' })
        triggerBlobDownload(blob, current.file_name || fallbackFilename)
        toast.success(`Archive prête et téléchargée : ${current.file_name || fallbackFilename}`, { id: toastId })
        return current
      }

      if (current.status === 'failed') {
        window.dispatchEvent(new Event('encg:export-jobs-changed'))
        toast.error(current.error || `Échec de l'export (${label}).`, { id: toastId })
        return current
      }

      const progressText = current.total > 0
        ? `${current.progress}/${current.total} (${current.percent}%)`
        : `${current.percent}%`
      toast.loading(`${label} en cours : ${progressText}`, { id: toastId })

      await new Promise((resolve) => window.setTimeout(resolve, pollIntervalMs))
    }

    toast.error(`L'export prend plus de temps que prévu. Réessayez ou consultez vos exports.`, { id: toastId })
    return null
  } catch (err: any) {
    const message = err?.response?.data?.message || err?.message || `Erreur lors de l'export (${label}).`
    toast.error(message, { id: toastId })
    return null
  }
}
