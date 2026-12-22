import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/shared/lib/api';
import { toast } from 'sonner';
import {
  History, Calendar, CheckCircle2, AlertCircle,
  ChevronDown, ChevronUp, Sparkles, FileArchive, RefreshCw,
  PackageOpen, Clock, ArrowDownCircle,
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface Preview {
  applied?: boolean;
  source_year: string;
  target_year: string;
  created: number;
  candidates: { module: string; group: string; hours: number; session_type: string }[];
  skipped: { module: string; group: string; reason: string }[];
}

export default function AssignmentCarryForwardPanel({ years }: { years: { id: string | number; label: string; is_current?: boolean }[] }) {
  const [source, setSource] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const client = useQueryClient();

  const onMutationError = (err: any) => toast.error(err.response?.data?.message || 'Opération impossible.');

  const carry = useMutation({
    mutationFn: (apply: boolean) =>
      api.post('/professor-assignments/carry-forward', { source_year_id: Number(source), apply }).then(res => res.data.data as Preview),
    onSuccess: (data, apply) => {
      setPreview({ ...data, applied: apply });
      if (apply) {
        toast.success('Affectations reconduites avec succès !');
        client.invalidateQueries({ queryKey: ['professor-assignments'] });
        client.invalidateQueries({ queryKey: ['edt-campaign-workspace'] });
      }
    },
    onError: onMutationError,
  });

  const download = useMutation({
    mutationFn: () => api.get('/professor-assignments/orders-zip', { responseType: 'blob' }),
    onSuccess: response => {
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ordres-de-service-encg.zip';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Archive ZIP des Ordres de Service téléchargée avec succès.');
    },
    onError: async (err: any) => {
      try {
        const message = JSON.parse(await err.response.data.text()).message;
        toast.error(message || 'Export impossible.');
      } catch {
        toast.error('Export ZIP des Ordres de Service impossible.');
      }
    },
  });

  const prevYears = years.filter(y => !y.is_current);
  const selectedYear = prevYears.find(y => String(y.id) === String(source));

  return (
    <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-card shadow-xs overflow-hidden">
      {/* Slim Practical Header + Inline Controls */}
      <div className="p-4 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60">
            <History className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-extrabold tracking-tight text-foreground dark:text-white">
                Reconduction &amp; Export des Ordres de Service
              </h2>
              {selectedYear && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800">
                  <Calendar className="w-3 h-3" /> {selectedYear.label}
                </span>
              )}
              {preview && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800">
                  <PackageOpen className="w-3 h-3" /> {preview.candidates.length} détectées
                  {preview.skipped.length > 0 && ` · ${preview.skipped.length} ignorées`}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              Reconduisez les charges d'une année précédente en un clic ou exportez l'archive ZIP complète.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative min-w-[175px]">
            <label htmlFor="carry-forward-source" className="sr-only">Année source</label>
            <select
              id="carry-forward-source"
              value={source}
              disabled={carry.isPending}
              onChange={event => { setSource(event.target.value); setPreview(null); }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-bold text-foreground dark:text-white outline-none focus:border-primary cursor-pointer"
            >
              <option value="">Année source...</option>
              {prevYears.map(year => <option key={year.id} value={year.id}>{year.label}</option>)}
            </select>
          </div>

          <button
            type="button"
            disabled={!source || carry.isPending}
            onClick={() => carry.mutate(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            {carry.isPending ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>Prévisualiser</span>
          </button>

          <button
            type="button"
            disabled={!preview || preview.applied || preview.candidates.length === 0 || carry.isPending}
            onClick={() => carry.mutate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Appliquer</span>
          </button>

          <button
            type="button"
            disabled={download.isPending}
            onClick={() => download.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-bold text-[#1a3673] dark:text-blue-300 shadow-2xs transition cursor-pointer disabled:opacity-50"
            title="Télécharger tous les Ordres de Service en archive ZIP"
          >
            {download.isPending ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <FileArchive className="h-3.5 w-3.5" />}
            <span>Ordres ZIP</span>
          </button>

          {preview && (
            <button
              type="button"
              onClick={() => setIsExpanded(v => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-2 text-xs font-bold text-muted-foreground hover:text-foreground transition cursor-pointer"
            >
              <span>{isExpanded ? 'Masquer' : 'Détails'}</span>
              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      {preview && (
        <div className="border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-foreground dark:text-white">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-primary" />
              <span>{preview.source_year} → {preview.target_year}</span>
              {preview.applied && (
                <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2.5 py-0.5 text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">
                  {preview.created} créées
                </span>
              )}
            </div>
            {preview.applied && (
              <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {preview.created} affectations reconduites. Les affectations existantes sont conservées.
              </p>
            )}
          </div>

          {isExpanded && (
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <ArrowDownCircle className="h-3.5 w-3.5" /> À reconduire ({preview.candidates.length})
                </h3>
                <ul className="max-h-52 space-y-1.5 overflow-auto pr-1">
                  {preview.candidates.map((c, i) => (
                    <li key={i} className="flex items-center justify-between rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs text-foreground">
                      <span className="font-semibold">{c.module} · {c.group}</span>
                      <span className="text-muted-foreground font-mono">{c.session_type} · {c.hours}h</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5" /> Ignorées ({preview.skipped.length})
                </h3>
                <ul className="max-h-52 space-y-1.5 overflow-auto pr-1">
                  {preview.skipped.map((s, i) => (
                    <li key={i} className="rounded-xl bg-white dark:bg-slate-800 border border-rose-200/70 dark:border-rose-900/60 px-3 py-2 text-xs text-foreground">
                      <span className="font-semibold">{s.module} · {s.group}</span>
                      <span className="block text-rose-600 dark:text-rose-400 mt-0.5">{s.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
