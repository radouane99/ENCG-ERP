import { useCallback, useEffect, useRef, useState } from 'react'
import { Archive, Download, Loader2, CheckCircle2, AlertCircle, RefreshCw, Clock } from 'lucide-react'
import { toast } from 'sonner'
import api from '@shared/lib/api'
import { cn } from '@shared/lib/utils'
import { useAuthStore } from '@stores/authStore'
import { ADMIN_ROLES, userCanAccessRoles } from '@shared/lib/routeAccess'
import type { ExportJobState } from '@shared/lib/exportJobs'

const EXPORT_TYPE_LABELS: Record<string, string> = {
  documents_zip: 'Archive ZIP Documents',
  convocations_zip: 'Archive ZIP Convocations',
}

export function ExportsDrawerButton() {
  const { user } = useAuthStore()
  const [open, setOpen] = useState(false)
  const [jobs, setJobs] = useState<ExportJobState[]>([])
  const [isFetching, setIsFetching] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const inFlightRef = useRef(false)

  const canSeeExports = userCanAccessRoles(user?.roles, ADMIN_ROLES)

  const fetchJobs = useCallback(async () => {
    if (!canSeeExports || inFlightRef.current) return
    inFlightRef.current = true
    setIsFetching(true)
    try {
      const res = await api.get('/export-jobs', { suppressToast: true } as any)
      setJobs(Array.isArray(res.data?.data) ? res.data.data : [])
    } catch {
      // Keep current list on transient network errors
    } finally {
      inFlightRef.current = false
      setIsFetching(false)
    }
  }, [canSeeExports])

  useEffect(() => {
    if (!canSeeExports) return
    void fetchJobs()
    const onChanged = () => {
      void fetchJobs()
    }
    window.addEventListener('encg:export-jobs-changed', onChanged)
    return () => window.removeEventListener('encg:export-jobs-changed', onChanged)
  }, [canSeeExports, fetchJobs])

  const activeCount = jobs.filter((j) => j.status === 'queued' || j.status === 'running').length

  // Poll automatically only while an export is actively running or the panel is open
  useEffect(() => {
    if (!canSeeExports || (activeCount === 0 && !open)) return
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchJobs()
      }
    }, activeCount > 0 ? 3000 : 15_000)
    return () => window.clearInterval(interval)
  }, [canSeeExports, activeCount, open, fetchJobs])

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  if (!canSeeExports) return null

  const readyCount = jobs.filter((j) => j.status === 'completed').length

  const handleDownload = async (job: ExportJobState) => {
    if (downloadingId) return
    setDownloadingId(job.id)
    try {
      const res = await api.get(`/export-jobs/${job.id}/download`, {
        responseType: 'blob',
        headers: { Accept: 'application/zip, application/octet-stream' },
      })
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/zip' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = job.file_name || `Export_${job.id.slice(0, 8)}.zip`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000)
      toast.success(`Archive téléchargée : ${job.file_name || 'Export.zip'}`)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Fichier expiré ou indisponible.')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev)
          if (!open) void fetchJobs()
        }}
        data-testid="exports-drawer-button"
        aria-label="Mes Exports ZIP"
        title="Mes Exports en arrière-plan (ZIP)"
        className={cn(
          'relative inline-flex items-center justify-center p-2 rounded-xl transition-colors cursor-pointer',
          activeCount > 0
            ? 'text-primary bg-primary/10 hover:bg-primary/15'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted',
        )}
      >
        {activeCount > 0 ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Archive className="w-4 h-4" />
        )}
        {activeCount > 0 ? (
          <span className="absolute -top-0.5 -end-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
            {activeCount}
          </span>
        ) : readyCount > 0 ? (
          <span className="absolute top-1.5 end-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500" />
        ) : null}
      </button>

      {open && (
        <div
          data-testid="exports-drawer-panel"
          className="absolute end-0 mt-2 w-80 sm:w-96 rounded-2xl bg-card border border-border shadow-xl z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/40">
            <div className="flex items-center gap-2">
              <Archive className="w-4 h-4 text-primary" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-foreground">
                Mes Exports (24h)
              </span>
            </div>
            <button
              type="button"
              onClick={() => void fetchJobs()}
              disabled={isFetching}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              title="Actualiser"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {jobs.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                Aucun export récent. Les archives ZIP générées en arrière-plan apparaissent ici pendant 24h.
              </div>
            ) : (
              jobs.map((job) => {
                const isRunning = job.status === 'queued' || job.status === 'running'
                const isDone = job.status === 'completed'
                const isFailed = job.status === 'failed'
                return (
                  <div key={job.id} className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-muted/30 transition-colors">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isRunning && <Loader2 className="w-3.5 h-3.5 text-primary animate-spin shrink-0" />}
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        {isFailed && <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                        <p className="text-xs font-bold text-foreground truncate">
                          {job.file_name || EXPORT_TYPE_LABELS[job.type] || job.type}
                        </p>
                      </div>

                      {isRunning && (
                        <div className="mt-1.5">
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full bg-primary transition-all duration-300"
                              style={{ width: `${Math.max(8, job.percent)}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-1">
                            {job.total > 0 ? `${job.progress}/${job.total} (${job.percent}%)` : 'En file d’attente...'}
                          </p>
                        </div>
                      )}

                      {isFailed && (
                        <p className="text-[11px] text-rose-600 mt-0.5 line-clamp-2">
                          {job.error || 'Échec de la génération.'}
                        </p>
                      )}

                      {isDone && (
                        <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>
                            {job.completed_at
                              ? new Date(job.completed_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
                              : 'Prêt'}
                          </span>
                        </p>
                      )}
                    </div>

                    {isDone && (
                      <button
                        type="button"
                        onClick={() => void handleDownload(job)}
                        disabled={downloadingId === job.id}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                      >
                        {downloadingId === job.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>ZIP</span>
                      </button>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
