import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, PlusCircle, Search } from 'lucide-react';

export interface CadreOption {
  label: string;
  ar: string;
}

const STAFF_CADRES_OPTIONS: CadreOption[] = [
  { label: 'Administrateur 1er Grade', ar: 'متصرف من الدرجة الأولى' },
  { label: 'Administrateur 2ème Grade', ar: 'متصرف من الدرجة الثانية' },
  { label: 'Administrateur 3ème Grade', ar: 'متصرف من الدرجة الثالثة' },
  { label: 'Technicien 1er Grade', ar: 'تقني من الدرجة الأولى' },
  { label: 'Technicien 2ème Grade', ar: 'تقني من الدرجة الثانية' },
  { label: 'Technicien 3ème Grade', ar: 'تقني من الدرجة الثالثة' },
  { label: "Ingénieur d'État 1er Grade", ar: 'مهندس دولة من الدرجة الأولى' },
  { label: 'Adjoint Administratif', ar: 'مساعد إداري' },
  { label: 'Adjoint Technique', ar: 'مساعد تقني' },
  { label: "Professeur de l'Enseignement Supérieur (PES)", ar: 'أستاذ التعليم العالي' },
  { label: 'Maître de Conférences (MC)', ar: 'أستاذ محاضر' },
];

interface CadreGradeComboboxProps {
  value: string;
  valueAr?: string;
  isCustom: boolean;
  isRTL?: boolean;
  onSelectOption: (option: CadreOption) => void;
  onSelectCustom: () => void;
}

export default function CadreGradeCombobox({
  value,
  valueAr,
  isCustom,
  isRTL = false,
  onSelectOption,
  onSelectCustom,
}: CadreGradeComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.setTimeout(() => searchInputRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? STAFF_CADRES_OPTIONS.filter(
        (opt) => opt.label.toLowerCase().includes(q) || opt.ar.toLowerCase().includes(q)
      )
    : STAFF_CADRES_OPTIONS;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
          open
            ? 'border-[#133A72] ring-2 ring-[#133A72]/15 bg-white dark:bg-slate-800'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#133A72]/60'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 flex-1 min-w-0">
          <span className="text-xs font-bold text-[#0A1E3D] dark:text-slate-100 truncate">
            {isCustom ? value || 'Cadre personnalisé…' : value}
          </span>
          {valueAr && (
            <span
              dir="rtl"
              lang="ar"
              className="text-[11px] font-semibold text-[#006233] dark:text-emerald-300 bg-[#F0F9F4] dark:bg-emerald-950/50 border border-[#006233]/20 rounded-md px-1.5 py-0.5 truncate"
            >
              {valueAr}
            </span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-slate-500 shrink-0 transition-transform duration-200 ${open ? 'rotate-180 text-[#133A72]' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-[0_18px_40px_-14px_rgba(11,31,63,0.32)] overflow-hidden"
        >
          {/* Search Bar */}
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
            <div className="relative">
              <Search className={`h-3.5 w-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${isRTL ? 'right-2.5' : 'left-2.5'}`} />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isRTL ? 'ابحث عن الإطار أو الدرجة (عربي أو فرنسي)…' : 'Rechercher un cadre (FR ou العربية)…'}
                className={`w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-1.5 text-xs text-[#0A1E3D] dark:text-slate-100 placeholder:text-slate-400 focus:border-[#133A72] focus:outline-none ${isRTL ? 'pr-8 pl-2.5' : 'pl-8 pr-2.5'}`}
              />
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100/80 dark:divide-slate-800/80 p-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-500">
                {isRTL ? `لا توجد نتائج لـ « ${query} »` : `Aucun cadre trouvé pour « ${query} »`}
              </div>
            ) : (
              filtered.map((opt) => {
                const selected = !isCustom && opt.label === value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelectOption(opt);
                      setQuery('');
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#133A72]/10 dark:bg-[#133A72]/30 text-[#0B1F3F] dark:text-white'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-4 w-4 rounded-full flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#006233] text-white'
                            : 'border border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5" />}
                      </span>
                      <span className="text-xs font-semibold truncate">{opt.label}</span>
                    </div>
                    <span
                      dir="rtl"
                      lang="ar"
                      className={`text-[11px] font-semibold shrink-0 px-1.5 py-0.5 rounded ${
                        selected
                          ? 'bg-[#006233] text-white'
                          : 'text-[#006233] dark:text-emerald-300 bg-[#F0F9F4] dark:bg-emerald-950/40'
                      }`}
                    >
                      {opt.ar}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Custom Cadre Footer Action */}
          <div className="p-1.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
            <button
              type="button"
              onClick={() => {
                onSelectCustom();
                setQuery('');
                setOpen(false);
              }}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#DFA642] bg-[#FFFDF7] dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/40 px-2.5 py-1.5 text-xs font-bold text-[#9A6E1B] dark:text-[#F4D37E] cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>{isRTL ? 'إطار أو درجة أخرى مخصصة…' : 'Autre cadre / grade personnalisé…'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
