import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, FileText, Mail, RotateCcw, Save } from 'lucide-react'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'
import { cn } from '@shared/lib/utils'

interface TemplateItem {
  key: string
  category: 'email' | 'pdf'
  label: string
  description: string
  subject: string | null
  body: string
  default_subject: string | null
  default_body: string
  variables: string[]
  sample_data: Record<string, string>
  is_customized: boolean
}

function interpolateLocal(template: string, vars: Record<string, string>): string {
  let out = template
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, v).replaceAll(`{{ ${k} }}`, v)
  }
  return out
}

export default function OfficialTemplatesPanel() {
  const qc = useQueryClient()
  const [selectedKey, setSelectedKey] = useState<string>('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)

  const query = useQuery({
    queryKey: ['admin-official-templates'],
    queryFn: () =>
      api.get<{ success: boolean; data: TemplateItem[] }>('/admin/official-templates').then((r) => r.data.data),
  })

  const templates = useMemo(() => query.data ?? [], [query.data])
  const selected = useMemo(
    () => templates.find((t) => t.key === selectedKey) ?? templates[0],
    [templates, selectedKey]
  )

  useEffect(() => {
    if (!selectedKey && templates.length > 0) {
      setSelectedKey(templates[0].key)
    }
  }, [templates, selectedKey])

  useEffect(() => {
    if (selected) {
      setSubject(selected.subject ?? '')
      setBody(selected.body ?? '')
    }
  }, [selected])

  async function handleSave() {
    if (!selected) return
    setSaving(true)
    try {
      await api.put(`/admin/official-templates/${selected.key}`, {
        subject: selected.category === 'email' ? subject : null,
        body,
      })
      toast.success('Modèle officiel enregistré.')
      void qc.invalidateQueries({ queryKey: ['admin-official-templates'] })
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data?.message ??
          'Erreur lors de l’enregistrement.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleReset() {
    if (!selected) return
    setResetting(true)
    try {
      await api.post('/admin/official-templates/reset', { key: selected.key })
      toast.success('Modèle réinitialisé par défaut.')
      void qc.invalidateQueries({ queryKey: ['admin-official-templates'] })
    } catch {
      toast.error('Erreur lors de la réinitialisation.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[290px_1fr]">
      {/* Catalog Sidebar */}
      <div className="space-y-2">
        {templates.map((tpl) => {
          const active = selected?.key === tpl.key
          const Icon = tpl.category === 'email' ? Mail : FileText
          return (
            <button
              key={tpl.key}
              type="button"
              onClick={() => setSelectedKey(tpl.key)}
              className={cn(
                'flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition',
                active
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-border bg-card hover:border-primary/40 hover:bg-muted/30'
              )}
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', active ? 'text-[#F5DC8B]' : 'text-primary')} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">{tpl.label}</p>
                <p className={cn('mt-0.5 text-[11px]', active ? 'text-white/80' : 'text-muted-foreground')}>
                  {tpl.category.toUpperCase()} {tpl.is_customized ? '• Personnalisé' : '• Défaut'}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      {/* Editor + Live Preview */}
      {selected ? (
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h3 className="text-lg font-bold text-foreground">{selected.label}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{selected.description}</p>
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground">Variables dynamiques (clic pour insérer) :</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selected.variables.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setBody((prev) => `${prev}{{${v}}}`)}
                  className="rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-1 font-mono text-xs font-semibold text-primary transition hover:bg-primary/15"
                >
                  {`{{${v}}}`}
                </button>
              ))}
            </div>
          </div>

          {selected.category === 'email' && (
            <label className="block text-sm font-medium">
              Objet de l’email
              <input
                type="text"
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
          )}

          <label className="block text-sm font-medium">
            Contenu officiel
            <textarea
              rows={7}
              className="mt-1.5 w-full rounded-xl border border-border bg-background p-3.5 font-mono text-xs leading-relaxed focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>

          {/* Instant Live Preview */}
          <div className="rounded-xl border border-dashed border-primary/30 bg-muted/30 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
              <Eye className="h-3.5 w-3.5" />
              Aperçu instantané (données d’exemple)
            </div>
            {selected.category === 'email' && (
              <p className="mt-2 text-sm font-bold text-foreground">
                Objet : {interpolateLocal(subject, selected.sample_data)}
              </p>
            )}
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-foreground/90">
              {interpolateLocal(body, selected.sample_data)}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <Button
              variant="outline"
              leadingIcon={<RotateCcw className="h-4 w-4" />}
              isLoading={resetting}
              onClick={handleReset}
            >
              Rétablir le défaut
            </Button>
            <Button leadingIcon={<Save className="h-4 w-4" />} isLoading={saving} onClick={handleSave}>
              Enregistrer le modèle
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Chargement des modèles officiels...
        </div>
      )}
    </div>
  )
}
