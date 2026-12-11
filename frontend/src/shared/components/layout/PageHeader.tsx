import type { ReactNode } from 'react'
import { cn } from '@shared/lib/utils'
import { KhatamStar, ZelligeFrieze } from './FassiZelligeMotifs'

export interface PageHeaderProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  className?: string
  titleLang?: string
  variant?: 'default' | 'banner'
}

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
  titleLang,
  variant = 'default',
}: PageHeaderProps) {
  const isBanner = variant === 'banner'

  if (isBanner) {
    return (
      <div className={cn('erp-page-banner !border-t-0 overflow-hidden mb-6', className)}>
        <ZelligeFrieze height={5} />
        <div className="erp-page-header !mb-0 p-6 sm:p-7">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#DFA642] mb-1.5">
              <KhatamStar className="h-3 w-3 shrink-0" />
              <span>ENCG Fès — USMBA</span>
            </p>
            <h1 lang={titleLang} className="erp-page-title text-white">
              {title}
            </h1>
            {subtitle ? (
              <p className="text-sm mt-1.5 text-blue-100/85 leading-relaxed">{subtitle}</p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('erp-page-header border-b border-border/80 pb-4', className)}>
      <div className="min-w-0">
        <h1 lang={titleLang} className="erp-page-title text-foreground">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-sm mt-1 text-muted-foreground leading-relaxed">{subtitle}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  )
}

export default PageHeader
