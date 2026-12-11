import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import api from '@shared/lib/api'
import { cn } from '@shared/lib/utils'
import { useAuthStore } from '@stores/authStore'
import type { PortalContent } from '@features/public/api/usePublicPortal'

const ALLOWED_ROLES = new Set([
  'admin',
  'super-admin',
  'super_admin',
  'institution-admin',
  'institution_admin',
  'director',
])

function canManageAdmissionsVisibility(user: ReturnType<typeof useAuthStore.getState>['user']): boolean {
  if (!user) return false
  const roles = (Array.isArray(user.roles) ? user.roles : []).map((r) => String(r).toLowerCase())
  return roles.some((role) => ALLOWED_ROLES.has(role))
}

interface AdmissionsPortalVisibilityToggleProps {
  variant?: 'card' | 'banner' | 'compact'
  className?: string
  onChanged?: (data: PortalContent) => void
}

export default function AdmissionsPortalVisibilityToggle({
  variant = 'card',
  className,
  onChanged,
}: AdmissionsPortalVisibilityToggleProps) {
  const actor = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const authorized = canManageAdmissionsVisibility(actor)

  const portalQuery = useQuery({
    queryKey: ['admin-public-portal', actor?.institution_id, actor?.id],
    queryFn: async () => (await api.get('/admin/public-portal')).data.data as PortalContent,
    enabled: authorized,
    refetchOnWindowFocus: false,
  })

  const mutation = useMutation({
    mutationFn: async (nextVisible: boolean) => {
      const response = await api.patch('/admin/public-portal/admissions-visibility', {
        admissions_public_visible: nextVisible,
      })
      return response.data.data as PortalContent
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin-public-portal', actor?.institution_id, actor?.id], updated)
      queryClient.invalidateQueries({ queryKey: ['public-portal-content'] })
      onChanged?.(updated)
      toast.success(
        updated.admissions_public_visible
          ? 'Inscriptions affichées sur la page d’accueil (période de rentrée active).'
          : 'Inscriptions masquées de la page d’accueil (hors période d’inscription).'
      )
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          'Impossible de modifier la visibilité des inscriptions sur le portail public.'
      )
    },
  })

  if (!authorized) return null

  const isVisible = Boolean(portalQuery.data?.admissions_public_visible)
  const isBusy = portalQuery.isPending || mutation.isPending

  const handleToggle = () => {
    if (isBusy) return
    mutation.mutate(!isVisible)
  }

  if (variant === 'banner') {
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={handleToggle}
        title={
          isVisible
            ? 'Cliquer pour masquer le calendrier, le guide et l’admissibilité TAFEM/CNAEM sur la page publique'
            : 'Cliquer pour afficher les sections d’inscription TAFEM/CNAEM sur la page publique (début d’année)'
        }
        className={cn(
          'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60',
          isVisible
            ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/40 hover:bg-emerald-500/30'
            : 'bg-white/10 text-blue-100 border-white/20 hover:bg-white/18',
          className
        )}
      >
        {isBusy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : isVisible ? (
          <Eye className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
        ) : (
          <EyeOff className="w-3.5 h-3.5 text-[#DFA642] shrink-0" />
        )}
        <span>
          {isVisible ? 'Inscriptions publiques : Visibles' : 'Inscriptions publiques : Masquées'}
        </span>
      </button>
    )
  }

  if (variant === 'compact') {
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={handleToggle}
        className={cn(
          'flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl font-bold border transition-all text-xs uppercase tracking-wider cursor-pointer backdrop-blur-md disabled:opacity-60',
          isVisible
            ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-300/35'
            : 'bg-white/10 hover:bg-white/20 text-white border-white/15',
          className
        )}
      >
        {isBusy ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : isVisible ? (
          <Eye className="w-4 h-4 text-emerald-300 shrink-0" />
        ) : (
          <EyeOff className="w-4 h-4 text-amber-300 shrink-0" />
        )}
        <span>{isVisible ? 'Masquer sur Accueil' : 'Afficher sur Accueil'}</span>
      </button>
    )
  }

  return (
    <div
      className={cn(
        'rounded-xl border p-4 sm:p-5 transition-colors',
        isVisible
          ? 'border-[#2A7B76]/35 bg-[#2A7B76]/8 dark:bg-[#2A7B76]/12'
          : 'border-border bg-muted/40 dark:bg-card/80',
        className
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Visibilité des inscriptions — Portail public</span>
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border',
                isVisible
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-amber-300/80 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isVisible ? 'bg-emerald-600' : 'bg-amber-500'
                )}
              />
              {isVisible ? 'Affichées (période d’inscription)' : 'Masquées (hors période)'}
            </span>
          </div>
          <p className="text-xs leading-5 text-muted-foreground max-w-2xl">
            {isVisible
              ? 'Le calendrier des inscriptions, le guide TAFEM / CNAEM, l’outil d’admissibilité et les liens d’inscription sont actuellement visibles sur la page d’accueil. Désactivez cette option dès la clôture des inscriptions pour alléger le portail.'
              : 'Toutes les sections d’inscription (Calendrier, Comment s’inscrire ?, Admissibilité TAFEM/CNAEM et boutons d’inscription) sont masquées de la page d’accueil. Activez cette option uniquement en début d’année universitaire.'}
          </p>
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={handleToggle}
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60',
            isVisible
              ? 'border-[#A31F24]/30 bg-[#A31F24] text-white hover:bg-[#89191d]'
              : 'border-primary bg-primary text-primary-foreground hover:opacity-95'
          )}
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isVisible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
          <span>
            {isVisible ? 'Masquer les inscriptions' : 'Afficher les inscriptions (rentrée)'}
          </span>
        </button>
      </div>
    </div>
  )
}
