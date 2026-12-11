import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Award, CheckCircle2, ImageUp, Loader2, Stamp, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@shared/lib/api'

export interface DirectorStampData {
  director_name: string
  director_title: string
  stamp_url: string | null
  signature_url: string | null
  updated_at: string | null
}

export default function DirectorStampPanel() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery<DirectorStampData>({
    queryKey: ['admin-director-stamp'],
    queryFn: async () => (await api.get('/admin/director-stamp')).data.data,
    refetchOnWindowFocus: false,
  })

  const [directorName, setDirectorName] = useState('')
  const [directorTitle, setDirectorTitle] = useState('Le Directeur')
  const [stampFile, setStampFile] = useState<File | null>(null)
  const [signatureFile, setSignatureFile] = useState<File | null>(null)
  const [stampPreview, setStampPreview] = useState<string | null>(null)
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null)
  const [removeStamp, setRemoveStamp] = useState(false)
  const [removeSignature, setRemoveSignature] = useState(false)

  useEffect(() => {
    if (data) {
      setDirectorName(data.director_name || 'Pr. EDDAKIR ABDELLATIF')
      setDirectorTitle(data.director_title || 'Le Directeur')
      setStampPreview(data.stamp_url)
      setSignaturePreview(data.signature_url)
      setRemoveStamp(false)
      setRemoveSignature(false)
    }
  }, [data])

  const saveMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData()
      fd.append('director_name', directorName.trim() || 'Pr. EDDAKIR ABDELLATIF')
      fd.append('director_title', directorTitle.trim() || 'Le Directeur')
      if (stampFile) fd.append('stamp_image', stampFile)
      if (signatureFile) fd.append('signature_image', signatureFile)
      if (removeStamp) fd.append('remove_stamp', '1')
      if (removeSignature) fd.append('remove_signature', '1')
      const res = await api.post('/admin/director-stamp', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return res.data.data as DirectorStampData
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin-director-stamp'], updated)
      setStampFile(null)
      setSignatureFile(null)
      toast.success('Cachet et signature officielle du Directeur enregistrés.')
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’enregistrer le cachet du Directeur.')
    },
  })

  const handleFile = (kind: 'stamp' | 'signature', file: File | null) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    if (kind === 'stamp') {
      setStampFile(file)
      setStampPreview(url)
      setRemoveStamp(false)
    } else {
      setSignatureFile(file)
      setSignaturePreview(url)
      setRemoveSignature(false)
    }
  }

  return (
    <section
      id="director-stamp"
      className="rounded-2xl border border-border bg-card p-5 md:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/15">
            <Stamp className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-foreground">Cachet &amp; Signature du Directeur</h2>
            <p className="text-xs text-muted-foreground">
              Injectés automatiquement sur les cartes étudiants PVC, attestations officielles et décharges de retrait.
            </p>
          </div>
        </div>
        {data?.updated_at && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Actif sur les documents
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          Chargement du cachet officiel…
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              saveMutation.mutate()
            }}
            className="lg:col-span-7 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Titre officiel
                <input
                  type="text"
                  value={directorTitle}
                  onChange={(e) => setDirectorTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Le Directeur"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium">
                Nom du Directeur
                <input
                  type="text"
                  required
                  value={directorName}
                  onChange={(e) => setDirectorName(e.target.value)}
                  maxLength={160}
                  placeholder="Pr. EDDAKIR ABDELLATIF"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 space-y-2.5">
                <div className="text-xs font-semibold text-foreground">
                  Cachet rond de l’établissement (PNG transparent)
                </div>
                <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-muted transition-colors">
                  <ImageUp className="h-4 w-4 text-primary" />
                  <span>{stampFile ? stampFile.name : 'Importer un cachet PNG'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => handleFile('stamp', e.target.files?.[0] || null)}
                  />
                </label>
                {stampPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setStampFile(null)
                      setStampPreview(null)
                      setRemoveStamp(true)
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-destructive hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" /> Retirer le cachet
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 space-y-2.5">
                <div className="text-xs font-semibold text-foreground">
                  Signature manuscrite (PNG transparent)
                </div>
                <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-muted transition-colors">
                  <ImageUp className="h-4 w-4 text-primary" />
                  <span>{signatureFile ? signatureFile.name : 'Importer une signature PNG'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => handleFile('signature', e.target.files?.[0] || null)}
                  />
                </label>
                {signaturePreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setSignatureFile(null)
                      setSignaturePreview(null)
                      setRemoveSignature(true)
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-destructive hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" /> Retirer la signature
                  </button>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-5 py-2.5 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Award className="h-4 w-4 text-[#DFA642]" />
                )}
                <span>Enregistrer le cachet officiel</span>
              </button>
            </div>
          </form>

          {/* Live Official Preview Box */}
          <div className="lg:col-span-5 rounded-xl border border-border bg-[#FCFBF8] dark:bg-[#0B172A] p-5 flex flex-col justify-between">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Aperçu sur la Carte Étudiant &amp; Attestations
            </div>
            <div className="my-4 flex items-center justify-center gap-4 rounded-lg border border-border/80 bg-white p-5 text-[#133A72]">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#133A72]/45 text-center text-[8px] font-bold uppercase leading-tight p-1 overflow-hidden">
                {stampPreview ? (
                  <img src={stampPreview} alt="Cachet officiel" className="h-full w-full object-contain" />
                ) : (
                  <span>USMBA Fès · ENCG · Direction</span>
                )}
              </div>
              <div className="text-center space-y-1">
                <div className="text-[11px] font-semibold italic">{directorTitle || 'Le Directeur'}</div>
                <div className="h-10 flex items-center justify-center">
                  {signaturePreview ? (
                    <img
                      src={signaturePreview}
                      alt="Signature Directeur"
                      className="max-h-10 max-w-[130px] object-contain"
                    />
                  ) : (
                    <span className="font-serif italic text-xs text-slate-400">[Signature officielle]</span>
                  )}
                </div>
                <div className="text-[10.5px] font-bold uppercase tracking-wide">
                  {directorName || 'Pr. EDDAKIR ABDELLATIF'}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Les fichiers PNG à fond transparent offrent le rendu le plus net sur les cartes PVC et PDF.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
