import React from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { cn } from '@shared/lib/utils';

export function StatCard({ label, value, icon, color }: {
  label: string;
  value: string | number;
  icon: string;
  color: 'slate' | 'emerald' | 'rose' | 'sky' | 'amber';
}) {
  const colorMap = {
    slate: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white',
    emerald: 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300',
    rose: 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300',
    sky: 'bg-sky-50/50 dark:bg-sky-950/20 border-sky-200 dark:border-sky-800/60 text-sky-700 dark:text-sky-300',
    amber: 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300',
  };

  return (
    <div className={cn('border rounded-2xl p-4 flex flex-col gap-2 shadow-2xs transition-all', colorMap[color])}>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs uppercase tracking-wider font-bold">{label}</span>
        <span className="text-base">{icon}</span>
      </div>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

export function PdfModeCard({ active, onClick, icon, title, subtitle }: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'relative flex flex-col items-start gap-2 p-3.5 rounded-2xl border text-left transition-all cursor-pointer',
        active
          ? 'bg-blue-50/80 dark:bg-emerald-950/30 border-[#1a3673] dark:border-emerald-500 ring-2 ring-[#1a3673]/20 dark:ring-emerald-500/40 shadow-sm'
          : 'bg-card border-border hover:border-slate-300',
      )}
    >
      {active && <CheckCircle2 className="absolute top-2.5 right-2.5 w-4 h-4 text-[#1a3673] dark:text-emerald-400" />}
      <div className={cn('p-1.5 rounded-lg', active ? 'text-[#1a3673] dark:text-emerald-400' : 'text-slate-400')}>{icon}</div>
      <div>
        <p className={cn('text-sm font-bold', active ? 'text-[#1a3673] dark:text-white' : 'text-slate-700 dark:text-foreground')}>{title}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{subtitle}</p>
      </div>
    </button>
  );
}

export function NoModulesPlaceholder() {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
        <ShieldAlert className="w-12 h-12 text-amber-600 dark:text-amber-400" />
      </div>
      <div className="text-center max-w-md">
        <h3 className="text-foreground dark:text-white font-bold text-lg mb-2">Aucun module affecté</h3>
        <p className="text-muted-foreground text-sm leading-relaxed">
          Vous n'avez pas encore de modules pédagogiques affectés pour cette année universitaire. Veuillez contacter la direction des études de l'ENCG Fès.
        </p>
      </div>
    </div>
  );
}
