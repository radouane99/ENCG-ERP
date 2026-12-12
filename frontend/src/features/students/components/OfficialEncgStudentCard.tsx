import QRCode from 'react-qr-code'
import { KhatamStar, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'
import { cn } from '@shared/lib/utils'

export interface EnrollmentHistoryCell {
  year: string
  level: string
  filiere?: string
  group?: string
}

export interface OfficialCardStudent {
  id?: number
  name: string
  first_name?: string | null
  last_name?: string | null
  first_name_ar?: string | null
  last_name_ar?: string | null
  email?: string | null
  academic_email?: string | null
  cne: string
  cin?: string | null
  filiere: string
  group: string
  sub_group?: string | null
  semester?: string | null
  first_enrollment_year?: string | null
  enrollment_history?: {
    ap_cells: EnrollmentHistoryCell[]
    dencg_cells: EnrollmentHistoryCell[]
  }
}

export interface OfficialCardStamp {
  director_name?: string | null
  director_title?: string | null
  stamp_url?: string | null
  signature_url?: string | null
}

export interface OfficialCardProps {
  cardNumber: string
  qrUrl: string
  academicYear: string
  photoUrl?: string | null
  status?: string
  expiresAt?: string | null
  student: OfficialCardStudent
  directorStamp?: OfficialCardStamp | null
  /** 'display' = crisp HD interactive preview (460x290), 'print' = exact ISO CR80 PVC 86mm x 54mm */
  size?: 'display' | 'print'
  className?: string
}

/**
 * Subtle engraved 12-point Moroccan Fassi Zellige guilloche security watermark SVG
 * (printed directly on the Gebs Ivory PVC surface to prevent photocopying).
 */
function ZelligeCardGuilloche({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.065]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id={compact ? 'encg-card-zellige-sm' : 'encg-card-zellige-lg'}
          width={compact ? 26 : 44}
          height={compact ? 26 : 44}
          patternUnits="userSpaceOnUse"
        >
          <path
            d={
              compact
                ? 'M13 0 L17 9 L26 13 L17 17 L13 26 L9 17 L0 13 L9 9 Z'
                : 'M22 0 L28.5 15.5 L44 22 L28.5 28.5 L22 44 L15.5 28.5 L0 22 L15.5 15.5 Z'
            }
            fill="none"
            stroke="#133A72"
            strokeWidth={compact ? 0.65 : 0.9}
          />
          <circle
            cx={compact ? 13 : 22}
            cy={compact ? 13 : 22}
            r={compact ? 3.2 : 5.5}
            fill="none"
            stroke="#C88A1B"
            strokeWidth={compact ? 0.55 : 0.75}
          />
        </pattern>
      </defs>
      <rect
        width="100%"
        height="100%"
        fill={`url(#${compact ? 'encg-card-zellige-sm' : 'encg-card-zellige-lg'})`}
      />
    </svg>
  )
}

function parseNameParts(student: OfficialCardStudent) {
  const tokens = (student.name || '').trim().split(/\s+/).filter(Boolean)
  const lastName = (student.last_name || tokens[0] || 'ÉTUDIANT').toUpperCase()
  const firstName = (student.first_name || tokens.slice(1).join(' ') || tokens[0] || '').toUpperCase()
  const initials = `${lastName.charAt(0)}${firstName.charAt(0)}`.toUpperCase() || 'E'
  return { lastName, firstName, initials }
}

/**
 * RECTO — Official ENCG Fès · USMBA Fassi Zellige Student Identity Card
 */
export function OfficialEncgCardRecto({
  cardNumber,
  qrUrl,
  academicYear,
  photoUrl,
  student,
  directorStamp,
  size = 'display',
  className,
}: OfficialCardProps) {
  const isPrint = size === 'print'
  const { lastName, firstName, initials } = parseNameParts(student)
  const directorTitle = directorStamp?.director_title || 'Le Directeur'
  const directorName = directorStamp?.director_name || 'Pr. EDDAKIR ABDELLATIF'
  const firstYear = student.first_enrollment_year || academicYear || '2026-2027'

  return (
    <div
      className={cn(
        'relative overflow-hidden flex flex-col justify-between select-none font-sans text-[#0B1F3F]',
        isPrint
          ? 'rounded-[7px] border border-slate-300 bg-[#FCFBF8]'
          : 'rounded-2xl border border-[#C8BFA9] bg-[#FCFBF8] shadow-[0_18px_42px_-20px_rgba(11,31,63,0.45)] w-full max-w-[468px] aspect-[86/54]',
        className
      )}
      style={isPrint ? { width: '86mm', height: '54mm', pageBreakInside: 'avoid' } : undefined}
    >
      {/* Engraved Fassi Zellige Security Watermark */}
      <ZelligeCardGuilloche compact={isPrint} />

      {/* Top Ceramic Zellige Crown Frieze */}
      <div className="relative z-10 shrink-0">
        <ZelligeFrieze height={isPrint ? 3 : 6} />
      </div>

      {/* Institutional Header Strip */}
      <div
        className={cn(
          'relative z-10 flex items-center justify-between bg-white/92 border-b border-[#133A72]/20',
          isPrint ? 'px-2 py-1' : 'px-4 py-2'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/logo-encg.png"
            alt="USMBA ENCG Fès"
            className={cn('w-auto object-contain shrink-0', isPrint ? 'h-5' : 'h-8')}
          />
          <div className="min-w-0 leading-tight">
            <div
              className={cn(
                'font-bold uppercase tracking-wider text-[#133A72] truncate',
                isPrint ? 'text-[5px]' : 'text-[8.5px]'
              )}
            >
              Université Sidi Mohamed Ben Abdellah — Fès
            </div>
            <div
              className={cn(
                'font-semibold text-[#4B596E] truncate',
                isPrint ? 'text-[4.5px]' : 'text-[8px]'
              )}
            >
              École Nationale de Commerce et de Gestion
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded bg-[#133A72] font-bold text-[#DFA642] tracking-wider uppercase',
              isPrint ? 'px-1.5 py-0.5 text-[5px]' : 'px-2 py-0.5 text-[9px]'
            )}
          >
            <KhatamStar size={isPrint ? 6 : 9} className="text-[#DFA642]" />
            <span>{academicYear}</span>
          </span>
        </div>
      </div>

      {/* Gold-trimmed Title Bar */}
      <div
        className={cn(
          'relative z-10 flex items-center justify-between bg-gradient-to-r from-[#0B1F3F] via-[#133A72] to-[#1A4B8C] text-white border-b border-[#DFA642]/70',
          isPrint ? 'px-2.5 py-0.5' : 'px-4 py-1'
        )}
      >
        <span
          className={cn(
            'font-extrabold uppercase tracking-[0.14em]',
            isPrint ? 'text-[5.5px]' : 'text-[10px]'
          )}
        >
          Carte d’Étudiant
        </span>
        <span
          className={cn(
            'font-mono text-[#DFA642] font-semibold',
            isPrint ? 'text-[5px]' : 'text-[9px]'
          )}
        >
          {cardNumber}
        </span>
        <span
          lang="ar"
          dir="rtl"
          className={cn('font-bold', isPrint ? 'text-[6px]' : 'text-[11px]')}
        >
          بطاقة الطالب
        </span>
      </div>

      {/* Card Body: Left Zellige Security Spine (Photo + QR) & Right Bilingual Identity */}
      <div
        className={cn(
          'relative z-10 flex flex-1 min-h-0 items-stretch',
          isPrint ? 'gap-2 px-2 py-1.5' : 'gap-3.5 px-4 py-2.5'
        )}
      >
        {/* Left Bleu de Fès Photo + QR Pillar */}
        <div
          className={cn(
            'shrink-0 flex flex-col items-center justify-between rounded-lg bg-gradient-to-b from-[#0B1F3F] to-[#133A72] border border-[#DFA642]/50 shadow-xs',
            isPrint ? 'p-1 w-[16mm]' : 'p-1.5 w-[90px]'
          )}
        >
          <div
            className={cn(
              'w-full overflow-hidden rounded bg-[#FCFBF8] border border-[#DFA642]/80 flex items-center justify-center',
              isPrint ? 'h-[17.5mm]' : 'h-[100px]'
            )}
          >
            {photoUrl ? (
              <img src={photoUrl} alt={student.name} className="h-full w-full object-cover object-top" />
            ) : (
              <div className="flex flex-col items-center justify-center text-[#133A72]">
                <span className={cn('font-bold', isPrint ? 'text-[9px]' : 'text-lg')}>{initials}</span>
                <span className={cn('uppercase text-[#4B596E]', isPrint ? 'text-[3.5px]' : 'text-[7px]')}>
                  35×45 mm
                </span>
              </div>
            )}
          </div>

          <div
            className={cn('rounded bg-white flex items-center justify-center', isPrint ? 'p-0.5' : 'p-1')}
            style={{ backgroundColor: '#ffffff' }}
          >
            <QRCode value={qrUrl} size={isPrint ? 26 : 52} level="M" />
          </div>
        </div>

        {/* Right Bilingual FR/AR Identity & Director Stamp */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          {/* Identity rows */}
          <div className={cn('space-y-0.5', isPrint ? 'text-[6px] leading-tight' : 'text-[11px] leading-snug')}>
            <div className="flex items-baseline justify-between gap-1.5 border-b border-[#DFD8CA]/80 pb-0.5">
              <div className="truncate">
                <span className="text-[#4B596E] font-medium">Nom : </span>
                <strong className="font-bold text-[#0B1F3F] tracking-wide">{lastName}</strong>
              </div>
              <div dir="rtl" lang="ar" className="shrink-0 text-[#133A72] font-semibold">
                <span className="text-[#4B596E] font-normal">النسب : </span>
                {student.last_name_ar || '—'}
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-1.5 border-b border-[#DFD8CA]/80 pb-0.5">
              <div className="truncate">
                <span className="text-[#4B596E] font-medium">Prénom : </span>
                <strong className="font-bold text-[#0B1F3F]">{firstName}</strong>
              </div>
              <div dir="rtl" lang="ar" className="shrink-0 text-[#133A72] font-semibold">
                <span className="text-[#4B596E] font-normal">الاسم : </span>
                {student.first_name_ar || '—'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <div className="rounded bg-[#F1ECE2]/90 border border-[#DFD8CA] px-1.5 py-0.5 flex items-center justify-between gap-1">
                <span className="text-[#4B596E]">CNE</span>
                <strong className="font-mono text-[#0B1F3F] truncate">{student.cne}</strong>
              </div>
              <div className="rounded bg-[#F1ECE2]/90 border border-[#DFD8CA] px-1.5 py-0.5 flex items-center justify-between gap-1">
                <span className="text-[#4B596E]">CNIE</span>
                <strong className="font-mono text-[#0B1F3F] truncate">{student.cin || '—'}</strong>
              </div>
            </div>
          </div>

          {/* Academic Badge + Enrollment Pill */}
          <div className="flex flex-wrap items-center justify-between gap-1 my-0.5">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border border-[#2A7B76]/35 bg-[#2A7B76]/10 font-bold text-[#1F615D] truncate max-w-[60%]',
                isPrint ? 'px-1.5 py-0.5 text-[4.8px]' : 'px-2.5 py-0.5 text-[9px]'
              )}
            >
              {student.filiere}
              {student.sub_group ? ` · ${student.sub_group}` : student.group ? ` · ${student.group}` : ''}
            </span>
            <span
              className={cn(
                'rounded-full border border-[#C88A1B]/45 bg-[#FDF7EA] font-bold text-[#825610]',
                isPrint ? 'px-1.5 py-0.5 text-[4.8px]' : 'px-2.5 py-0.5 text-[9px]'
              )}
            >
              1re inscr. : {firstYear}
            </span>
          </div>

          {/* Director Stamp & Signature Footer */}
          <div className="flex items-end justify-between gap-2 pt-0.5 border-t border-[#DFD8CA]/70">
            <div className={cn('text-[#4B596E] leading-tight', isPrint ? 'text-[4.5px]' : 'text-[8px]')}>
              <div className="font-bold text-[#133A72]">ENCG Fès · USMBA</div>
              <div>Route d’Immouzer, B.P. A81</div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {directorStamp?.stamp_url ? (
                <img
                  src={directorStamp.stamp_url}
                  alt="Cachet officiel"
                  className={cn('object-contain opacity-90', isPrint ? 'h-6 w-6' : 'h-10 w-10')}
                />
              ) : (
                <div
                  className={cn(
                    'rounded-full border border-dashed border-[#133A72]/45 flex items-center justify-center text-center font-bold uppercase text-[#133A72]/70 leading-none',
                    isPrint ? 'h-5 w-5 text-[3px]' : 'h-9 w-9 text-[5.5px] p-0.5'
                  )}
                >
                  USMBA ENCG
                </div>
              )}

              <div className="text-center leading-none">
                <div className={cn('italic text-[#133A72] font-semibold', isPrint ? 'text-[4.8px]' : 'text-[8.5px]')}>
                  {directorTitle}
                </div>
                {directorStamp?.signature_url ? (
                  <img
                    src={directorStamp.signature_url}
                    alt="Signature Directeur"
                    className={cn('w-auto mx-auto object-contain my-0.5', isPrint ? 'h-3' : 'h-5')}
                  />
                ) : (
                  <div className={cn('font-serif italic text-[#4B596E]/70', isPrint ? 'text-[4.5px] my-0.5' : 'text-[8px] my-0.5')}>
                    Direction ENCG
                  </div>
                )}
                <div
                  className={cn(
                    'font-extrabold uppercase tracking-tight text-[#0B1F3F]',
                    isPrint ? 'text-[4.8px]' : 'text-[8.5px]'
                  )}
                >
                  {directorName}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * VERSO — Official ENCG Fès 7-Cell Academic Stamp Grid (3 AP + 4 DENCG) with Fassi Zellige Accent
 */
export function OfficialEncgCardVerso({
  cardNumber,
  academicYear,
  expiresAt,
  student,
  size = 'display',
  className,
}: OfficialCardProps) {
  const isPrint = size === 'print'
  const isPrep =
    !student.filiere ||
    student.filiere.toLowerCase().includes('prépa') ||
    student.filiere.toLowerCase().includes('prepa') ||
    student.filiere.toLowerCase().includes('tronc') ||
    student.filiere.toLowerCase().includes('ap')

  const expiryLabel = expiresAt
    ? new Date(expiresAt).toLocaleDateString('fr-FR')
    : `31/08/${new Date().getFullYear() + 1}`

  const apCells =
    student.enrollment_history &&
    (student.enrollment_history.ap_cells.length > 0 || student.enrollment_history.dencg_cells.length > 0)
      ? student.enrollment_history.ap_cells
      : isPrep
        ? [
            {
              year: academicYear,
              level: student.semester || '1ère année · S1-S2',
              group: student.sub_group || student.group,
            },
          ]
        : []

  const dencgCells =
    student.enrollment_history &&
    (student.enrollment_history.ap_cells.length > 0 || student.enrollment_history.dencg_cells.length > 0)
      ? student.enrollment_history.dencg_cells
      : !isPrep
        ? [
            {
              year: academicYear,
              level: student.semester || 'DENCG',
              filiere: student.filiere,
            },
          ]
        : []

  return (
    <div
      className={cn(
        'relative overflow-hidden flex flex-col justify-between select-none font-sans text-[#0B1F3F]',
        isPrint
          ? 'rounded-[7px] border border-slate-300 bg-[#FCFBF8]'
          : 'rounded-2xl border border-[#C8BFA9] bg-[#FCFBF8] shadow-[0_18px_42px_-20px_rgba(11,31,63,0.45)] w-full max-w-[468px] aspect-[86/54]',
        className
      )}
      style={isPrint ? { width: '86mm', height: '54mm', pageBreakInside: 'avoid' } : undefined}
    >
      <ZelligeCardGuilloche compact={isPrint} />

      {/* Diagonal Watermark */}
      <div
        className={cn(
          'pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06] -rotate-12 font-black tracking-[0.22em] text-[#133A72]',
          isPrint ? 'text-[22px]' : 'text-[44px]'
        )}
      >
        ENCG-Fès
      </div>

      {/* Top Ceramic Zellige Frieze */}
      <div className="relative z-10 shrink-0">
        <ZelligeFrieze height={isPrint ? 3 : 6} />
      </div>

      {/* Verso Title Bar */}
      <div
        className={cn(
          'relative z-10 flex items-center justify-between border-b border-[#DFD8CA] bg-white/85',
          isPrint ? 'px-2.5 py-1 text-[5.2px]' : 'px-4 py-1.5 text-[9.5px]'
        )}
      >
        <span className="font-bold uppercase tracking-wider text-[#133A72] inline-flex items-center gap-1.5">
          <KhatamStar size={isPrint ? 7 : 10} className="text-[#C88A1B]" />
          <span>Suivi des Inscriptions Annuelles</span>
        </span>
        <span className="font-mono text-[#4B596E]">CNE : {student.cne}</span>
      </div>

      {/* Official 7-Cell Stamp Grid (3 AP + 4 DENCG) */}
      <div
        className={cn(
          'relative z-10 flex-1 flex flex-col justify-center',
          isPrint ? 'px-2.5 py-1.5 gap-1.5' : 'px-4 py-3 gap-3'
        )}
      >
        {/* Row 1: Filières AP (3 dynamic cells) */}
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'font-bold text-[#133A72] shrink-0 leading-tight',
              isPrint ? 'w-[15mm] text-[5.8px]' : 'w-[86px] text-[10.5px]'
            )}
          >
            Filières AP :
          </span>
          <div className="grid grid-cols-3 flex-1 border border-[#133A72] bg-white/85 rounded-xs overflow-hidden">
            {[0, 1, 2].map((idx) => {
              const cell = apCells[idx]
              return (
                <div
                  key={idx}
                  className={cn(
                    idx < 2 && 'border-r border-[#133A72]',
                    'flex flex-col items-center justify-center text-center px-1',
                    isPrint ? 'h-[12.5mm] text-[5px]' : 'h-[62px] text-[9px]',
                    cell && 'bg-[#133A72]/6'
                  )}
                >
                  {cell && (
                    <>
                      <span className="font-bold text-[#0B1F3F]">{cell.year}</span>
                      <span className="font-semibold text-[#2A7B76] leading-tight truncate max-w-full">
                        {cell.level}
                      </span>
                      {cell.group && (
                        <span className="text-[#4B596E] truncate max-w-full">{cell.group}</span>
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Row 2: Filières DENCG (4 dynamic cells) */}
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'font-bold text-[#133A72] shrink-0 leading-tight',
              isPrint ? 'w-[15mm] text-[5.8px]' : 'w-[86px] text-[10.5px]'
            )}
          >
            Filières DENCG :
          </span>
          <div className="grid grid-cols-4 flex-1 border border-[#133A72] bg-white/85 rounded-xs overflow-hidden">
            {[0, 1, 2, 3].map((idx) => {
              const cell = dencgCells[idx]
              return (
                <div
                  key={idx}
                  className={cn(
                    idx < 3 && 'border-r border-[#133A72]',
                    'flex flex-col items-center justify-center text-center px-0.5',
                    isPrint ? 'h-[12.5mm] text-[4.8px]' : 'h-[62px] text-[8.5px]',
                    cell && 'bg-[#2A7B76]/8'
                  )}
                >
                  {cell && (
                    <>
                      <span className="font-bold text-[#0B1F3F]">{cell.year}</span>
                      {cell.filiere && (
                        <span className="font-semibold text-[#133A72] truncate max-w-full">
                          {cell.filiere}
                        </span>
                      )}
                      <span className="text-[#2A7B76] truncate max-w-full">{cell.level}</span>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Legal & Validity Row */}
      <div
        className={cn(
          'relative z-10 flex items-center justify-between text-[#4B596E]',
          isPrint ? 'px-2.5 pb-1 text-[5px]' : 'px-4 pb-1.5 text-[9px]'
        )}
      >
        <span className="font-bold text-[#0B1F3F]">VA : TAFEM / CNAEM</span>
        <span>N° {cardNumber}</span>
        <span>Validité : {expiryLabel}</span>
      </div>

      {/* Deep Bleu de Fès Bottom Bar */}
      <div
        className={cn(
          'relative z-10 flex items-center justify-between bg-[#0B1F3F] text-white border-t border-[#DFA642]/70',
          isPrint ? 'px-2.5 py-1 text-[5.2px]' : 'px-4 py-1.5 text-[9.5px]'
        )}
      >
        <span className="font-semibold tracking-wide text-[#DFA642]">www.encg.usmba.ac.ma</span>
        <span className="text-slate-300">Carte strictement personnelle · CNDP 09-08</span>
      </div>
    </div>
  )
}
