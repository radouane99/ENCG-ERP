import React from 'react'
import { LucideIcon } from 'lucide-react'

export interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  description?: string
  trend?: string
  trendUp?: boolean
  color?: 'blue' | 'amber' | 'purple' | 'emerald' | string
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon: Icon,
  description,
  trend,
  trendUp,
  color = 'blue',
}) => {
  const accentMap: Record<string, { border: string; iconBg: string }> = {
    blue: {
      border: 'border-t-[#133A72] dark:border-t-[#4e7cd1]',
      iconBg: 'bg-primary/10 text-primary',
    },
    amber: {
      border: 'border-t-[#C88A1B] dark:border-t-[#DFA642]',
      iconBg: 'bg-[#C88A1B]/12 text-[#8F6010] dark:text-[#DFA642]',
    },
    purple: {
      border: 'border-t-[#A31F24] dark:border-t-[#D85257]',
      iconBg: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#F07A7F]',
    },
    emerald: {
      border: 'border-t-[#2A7B76] dark:border-t-[#3CA19B]',
      iconBg: 'bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1]',
    },
  }

  const tone = accentMap[color] || {
    border: 'border-t-[#133A72] dark:border-t-[#4e7cd1]',
    iconBg: 'bg-muted text-muted-foreground',
  }

  return (
    <div className={`erp-surface border-t-[3px] ${tone.border} p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground truncate">
            {title}
          </p>
          <h3 className="mt-2 text-3xl font-bold tabular-nums text-foreground">{value}</h3>
        </div>
        <div className={`rounded-lg border border-border/60 p-3 shrink-0 ${tone.iconBg}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {(description || trend) && (
        <div className="mt-4 flex items-center text-xs border-t border-border/60 pt-3">
          {trend && (
            <span className={`font-semibold ${trendUp ? 'text-success' : 'text-destructive'}`}>
              {trend}
            </span>
          )}
          {description && (
            <span className={`${trend ? 'ms-2' : ''} text-muted-foreground`}>{description}</span>
          )}
        </div>
      )}
    </div>
  )
}
