import { useState } from 'react'
import { AlertCircle, CheckCircle2, Download, Loader2, Mail, Upload } from 'lucide-react'
import { toast } from 'sonner'
import api from '@shared/lib/api'

export default function AcademicEmailsImportPanel({ onImported }: { onImported?: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [successMsg, setSuccessMsg] = useState('')

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/admin/students/academic-emails-template', { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = 'canevas_emails_academiques_usmba.csv'
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch {
      toast.error('Impossible de télécharger le canevas CSV.')
    }
  }

  const handleImport = async () => {
    if (!file) {
      toast.error('Sélectionnez d’abord un fichier CSV.')
      return
    }
    setBusy(true)
    setErrors([])
    setSuccessMsg('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api.post('/admin/students/import-academic-emails', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const msg = res.data?.message || 'E-mails académiques importés.'
      setSuccessMsg(msg)
      setFile(null)
      toast.success(msg)
      onImported?.()
    } catch (err: any) {
      const payload = err?.response?.data
      if (Array.isArray(payload?.errors)) {
        setErrors(payload.errors)
      }
      toast.error(payload?.message || 'Import annulé : vérifiez le format du fichier.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/15">
            <Mail className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-foreground">E-mails académiques (@usmba.ac.ma)</h2>
            <p className="text-xs text-muted-foreground">
              Import atomique par fichier CSV (colonnes <code className="font-mono">CNE</code> et{' '}
              <code className="font-mono">EMAIL_ACADEMIQUE</code>, 5 000 lignes max). Les e-mails personnels sont conservés.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted px-3 py-2 text-xs font-semibold text-foreground transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-primary" />
          <span>Télécharger le canevas</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground cursor-pointer hover:bg-muted/40">
          <Upload className="h-3.5 w-3.5 text-primary" />
          <span className="truncate max-w-[260px]">
            {file ? file.name : 'Choisir un fichier CSV (@usmba.ac.ma)'}
          </span>
          <input
            type="file"
            accept=".csv,.txt"
            className="sr-only"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null)
              setErrors([])
              setSuccessMsg('')
            }}
          />
        </label>

        <button
          type="button"
          disabled={!file || busy}
          onClick={handleImport}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 text-[#DFA642]" />}
          <span>Importer les e-mails (atomique)</span>
        </button>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errors.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50/80 dark:border-red-900/60 dark:bg-red-950/40 p-3.5 space-y-1.5 text-xs text-red-800 dark:text-red-300">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Import annulé — {errors.length} anomalie(s) détectée(s) :</span>
          </div>
          <ul className="list-disc ps-5 space-y-0.5 max-h-36 overflow-y-auto font-mono text-[11px]">
            {errors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
