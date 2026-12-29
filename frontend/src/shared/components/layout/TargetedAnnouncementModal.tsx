import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Megaphone } from 'lucide-react'
import api from '@shared/lib/api'
import { useAuthStore } from '@stores/authStore'
import { Button } from '@shared/components/ui/Button'
import { cn } from '@shared/lib/utils'

interface PendingAnnouncement {
  id: string
  title: string
  body: string
  priority: 'info' | 'warning' | 'urgent'
  require_acknowledgment: boolean
  created_by_name: string
  created_at: string
  expires_at: string | null
}

export default function TargetedAnnouncementModal() {
  const { user } = useAuthStore()
  const [items, setItems] = useState<PendingAnnouncement[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user?.id) {
      setItems([])
      return
    }
    let cancelled = false
    api
      .get<{ success: boolean; data: PendingAnnouncement[] }>('/targeted-announcements/pending')
      .then((res) => {
        if (!cancelled && Array.isArray(res.data?.data)) {
          setItems(res.data.data)
        }
      })
      .catch(() => {
        // Silent fail so portal navigation is never blocked on transient network errors
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  if (items.length === 0) {
    return null
  }

  const current = items[0]
  const isUrgent = current.priority === 'urgent'

  async function handleAcknowledge() {
    setBusy(true)
    try {
      await api.post(`/targeted-announcements/${current.id}/acknowledge`)
      setItems((prev) => prev.filter((item) => item.id !== current.id))
      toast.success('Accusé de lecture enregistré.')
    } catch {
      toast.error('Impossible d’enregistrer votre accusé de lecture.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="targeted-announcement-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div
          className={cn(
            'flex items-center justify-between px-5 py-4 text-white',
            isUrgent
              ? 'bg-gradient-to-r from-rose-700 to-rose-900'
              : current.priority === 'warning'
                ? 'bg-gradient-to-r from-amber-600 to-amber-800'
                : 'bg-gradient-to-r from-[#0F2744] to-[#1B3A5C]'
          )}
        >
          <div className="flex items-center gap-2.5">
            {isUrgent ? <AlertTriangle className="h-5 w-5" /> : <Megaphone className="h-5 w-5" />}
            <span className="text-xs font-bold uppercase tracking-wider">
              Note officielle — Lecture obligatoire
            </span>
          </div>
          {items.length > 1 && (
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
              1 / {items.length}
            </span>
          )}
        </div>

        <div className="space-y-4 p-6">
          <div>
            <h2 id="targeted-announcement-title" className="text-lg font-bold text-foreground">
              {current.title}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Diffusée par {current.created_by_name}
              {current.expires_at ? ` • Valable jusqu’au ${current.expires_at}` : ''}
            </p>
          </div>
          <div className="max-h-64 overflow-y-auto whitespace-pre-line rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-foreground">
            {current.body}
          </div>
          <div className="flex justify-end pt-2">
            <Button
              onClick={handleAcknowledge}
              isLoading={busy}
              leadingIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              J’ai pris connaissance
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
