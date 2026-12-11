import { useState } from 'react'
import { Delete, Keyboard, X } from 'lucide-react'

const ARABIC_ROWS = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ', 'أ', 'إ', 'آ'],
]

interface ArabicKeyboardPopoverProps {
  value: string
  onChange: (next: string) => void
  label?: string
}

export default function ArabicKeyboardPopover({
  value,
  onChange,
  label = 'العربية',
}: ArabicKeyboardPopoverProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors cursor-pointer"
      >
        <Keyboard className="h-3.5 w-3.5" />
        <span lang="ar">{label}</span>
      </button>

      {open && (
        <div
          dir="rtl"
          className="mt-2 rounded-xl border border-border bg-card p-3 shadow-md space-y-1.5"
        >
          <div className="flex items-center justify-between pb-1 border-b border-border/70">
            <span className="text-[11px] font-semibold text-muted-foreground">
              لوحة المفاتيح العربية · Clavier virtuel arabe
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded hover:bg-muted cursor-pointer"
              aria-label="Fermer le clavier arabe"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {ARABIC_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex flex-wrap justify-center gap-1">
              {row.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => onChange(`${value}${ch}`)}
                  className="min-w-[28px] h-8 px-1.5 rounded-md border border-border bg-background hover:bg-primary hover:text-primary-foreground text-sm font-semibold transition-colors cursor-pointer"
                >
                  {ch}
                </button>
              ))}
            </div>
          ))}

          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onChange(`${value} `)}
              className="flex-1 max-w-[180px] h-8 rounded-md border border-border bg-muted/60 hover:bg-muted text-xs font-semibold cursor-pointer"
            >
              مسافة (Espace)
            </button>
            <button
              type="button"
              onClick={() => onChange(value.slice(0, -1))}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-border bg-muted/60 hover:bg-destructive/15 hover:text-destructive text-xs font-semibold cursor-pointer"
            >
              <Delete className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
