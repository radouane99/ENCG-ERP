import { createElement, useEffect, useMemo, useState } from 'react'
import QRCode from 'react-qr-code'
import { KhatamStar } from '@shared/components/layout/FassiZelligeMotifs'
import { cn } from '@shared/lib/utils'
import { buildCardArt, type CardSide } from './cardZelligeArt'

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
  /** 'display' = crisp HD interactive preview (470x296), 'print' = exact ISO CR80 PVC 85.6mm x 54mm */
  size?: 'display' | 'print'
  className?: string
}

/**
 * Print-proof SVG art canvas (white PVC base + Fassi zellige).
 * Vector fills print faithfully even when "Background graphics" is unchecked.
 * Geometry shared with the DomPDF export via cardZelligeArt.ts.
 */
function ZelligeCardCanvas({ side }: { side: CardSide }) {
  const primitives = useMemo(() => buildCardArt(side), [side])
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 856 540"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      {primitives.map((prim, idx) => createElement(prim.tag, { key: idx, ...prim.attrs }))}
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
 * RECTO — Royal Fassi Zellige Official ENCG Fès · USMBA Student Identity Card
 * Exact ISO CR80 proportion (85.6 × 54 mm). Print-proof vector SVG color layers.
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
  const [photoFailed, setPhotoFailed] = useState(false)
  useEffect(() => {
    setPhotoFailed(false)
  }, [photoUrl])
  const isPrint = size === 'print'
  const { lastName, firstName, initials } = parseNameParts(student)
  const directorTitle = directorStamp?.director_title || 'Le Directeur'
  const directorName = directorStamp?.director_name || 'Pr. EDDAKIR ABDELLATIF'
  const firstYear = student.first_enrollment_year || academicYear || '2026-2027'

  return (
    <div
      className={cn(
        'encg-pvc-card relative overflow-hidden flex flex-col select-none font-sans bg-white text-[#0A1E3D]',
        isPrint
          ? 'rounded-none'
          : 'rounded-2xl border border-slate-300/90 shadow-[0_22px_48px_-20px_rgba(10,30,61,0.38)] w-full max-w-[476px] aspect-[856/540]',
        className
      )}
      style={
        isPrint
          ? {
              width: '85.6mm',
              height: '54mm',
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }
          : {
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }
      }
    >
      {/* Print-proof SVG Art Background */}
      <ZelligeCardCanvas side="recto" />

      {/* Top Spacer for Ceramic Zellige Crown Frieze (21/540 ≈ 3.88%) */}
      <div className="relative z-10 shrink-0" style={{ height: '3.9%' }} />

      {/* Institutional Header Strip (82/540 ≈ 15.2%) */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between gap-2',
          isPrint ? 'px-[2.4mm]' : 'px-3.5'
        )}
        style={{ height: '15.2%' }}
      >
        <div className={cn('flex items-center min-w-0 flex-1', isPrint ? 'gap-[1.5mm]' : 'gap-2')}>
          <img
            src="/logo-encg.png"
            alt="USMBA ENCG Fès"
            className={cn('w-auto object-contain shrink-0', isPrint ? 'h-[6.0mm]' : 'h-8')}
          />
          <div className="min-w-0 flex-1 leading-tight overflow-hidden">
            <div
              className={cn(
                'font-bold uppercase tracking-[0.02em] text-[#9A6E1B] truncate',
                isPrint ? 'text-[3.1pt]' : 'text-[5.9px]'
              )}
            >
              Royaume du Maroc · Université Sidi Mohamed Ben Abdellah
            </div>
            <div
              className={cn(
                'font-extrabold uppercase tracking-[0.01em] text-[#0D2A54] truncate',
                isPrint ? 'text-[4.0pt]' : 'text-[7.7px]'
              )}
            >
              École Nationale de Commerce et de Gestion — Fès
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <div
            className={cn(
              'inline-flex items-center gap-1 rounded-md border border-[#DFA642] bg-[#0B1F3F] font-bold text-[#F4D37E] tracking-wider shadow-xs whitespace-nowrap',
              isPrint ? 'px-[1.4mm] py-[0.5mm] text-[4.5pt]' : 'px-2 py-0.5 text-[8.5px]'
            )}
            style={{ backgroundColor: '#0B1F3F' }}
          >
            <KhatamStar size={isPrint ? 5.5 : 8} className="text-[#F4D37E]" />
            <span>{academicYear}</span>
          </div>
        </div>
      </div>

      {/* Royal Title Ribbon: CARTE D'ÉTUDIANT / بطاقة الطالب (39.5/540 ≈ 7.3%) */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between text-white',
          isPrint ? 'px-[2.6mm]' : 'px-4'
        )}
        style={{ height: '7.3%' }}
      >
        <div className="flex items-center gap-1.5">
          <KhatamStar size={isPrint ? 6 : 9} className="text-[#F4D37E]" />
          <span
            className={cn(
              'font-extrabold uppercase tracking-[0.16em]',
              isPrint ? 'text-[5.4pt]' : 'text-[10px]'
            )}
          >
            Carte d’Étudiant
          </span>
        </div>

        <span
          className={cn(
            'font-mono font-bold text-[#F4D37E] tracking-wider',
            isPrint ? 'text-[4.8pt]' : 'text-[9px]'
          )}
        >
          {cardNumber}
        </span>

        <span
          lang="ar"
          dir="rtl"
          className={cn('font-bold text-white', isPrint ? 'text-[6pt]' : 'text-[11px]')}
        >
          بطاقة الطالب
        </span>
      </div>

      {/* Card Body: Left Biometric Pillar + Right Bilingual Identity (72% height) */}
      <div
        className={cn(
          'relative z-10 flex flex-1 min-h-0 items-stretch',
          isPrint ? 'px-[2.4mm] pt-[1.4mm] pb-[1.6mm] gap-[2.6mm]' : 'px-3.5 pt-2 pb-3 gap-4'
        )}
      >
        {/* Left Bleu de Fès Biometric Column (exact alignment over SVG pillar x=22..192 -> 19.86%) */}
        <div
          className={cn(
            'shrink-0 flex flex-col items-center justify-between',
            isPrint ? 'w-[17.0mm] py-[1.1mm] px-[1.15mm]' : 'w-[94px] py-1.5 px-1.5'
          )}
        >
          {/* Exact 35×45 mm (7:9) Portrait Frame with Gold Foil Border */}
          <div
            className={cn(
              'overflow-hidden rounded-[4px] border-[1.5px] border-[#E6B856] bg-white flex items-center justify-center shadow-inner',
              isPrint ? 'w-[14.7mm] h-[18.9mm]' : 'w-[80px] aspect-[7/9]'
            )}
          >
            {photoUrl && !photoFailed ? (
              <img
                src={photoUrl}
                alt={student.name}
                onError={() => setPhotoFailed(true)}
                className="h-full w-full object-cover object-[50%_20%]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center text-[#133A72]">
                <span className={cn('font-extrabold tracking-tight', isPrint ? 'text-[9pt]' : 'text-xl')}>
                  {initials}
                </span>
                <span
                  className={cn(
                    'uppercase tracking-wider text-[#64748B] font-semibold',
                    isPrint ? 'text-[3.4pt]' : 'text-[7px]'
                  )}
                >
                  Photo 35×45
                </span>
              </div>
            )}
          </div>

          {/* Crisp White Quiet-Zone QR Code */}
          <div className="flex flex-col items-center">
            <div
              className={cn(
                'rounded-[3px] bg-white border border-[#E6B856]/80 flex items-center justify-center shadow-xs',
                isPrint ? 'p-[0.7mm]' : 'p-1'
              )}
              style={{ backgroundColor: '#FFFFFF' }}
            >
              <QRCode value={qrUrl} size={isPrint ? 36 : 56} level="M" />
            </div>
            <span
              className={cn(
                'font-mono font-bold uppercase tracking-[0.14em] text-[#F4D37E] leading-none',
                isPrint ? 'text-[3.2pt] mt-[0.5mm]' : 'text-[6.5px] mt-1'
              )}
            >
              QR · VÉRIFIER
            </span>
          </div>
        </div>

        {/* Right Bilingual FR/AR Identity Panel (framed cleanly inside artisan border) */}
        <div
          className={cn(
            'flex-1 min-w-0 flex flex-col justify-between',
            isPrint ? 'py-[1.3mm] pr-[1.5mm]' : 'py-2.5 pr-3'
          )}
        >
          {/* Bilingual Name & National IDs */}
          <div className={cn(isPrint ? 'space-y-[0.8mm]' : 'space-y-1.5')}>
            {/* Nom / النسب */}
            <div className="flex items-baseline justify-between gap-2 border-b border-[#DCE5F0] pb-[0.6mm]">
              <div className="min-w-0 truncate">
                <span
                  className={cn(
                    'uppercase tracking-wider text-[#5A6A80] font-semibold',
                    isPrint ? 'text-[4.4pt]' : 'text-[8.5px]'
                  )}
                >
                  Nom ·{' '}
                </span>
                <strong
                  className={cn(
                    'font-extrabold text-[#0A1E3D] tracking-wide',
                    isPrint ? 'text-[6.6pt]' : 'text-[12.5px]'
                  )}
                >
                  {lastName}
                </strong>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className={cn(
                  'shrink-0 font-bold text-[#12386E]',
                  isPrint ? 'text-[6.2pt]' : 'text-[11.5px]'
                )}
              >
                <span className="font-normal text-[#5A6A80]">النسب : </span>
                {student.last_name_ar || '—'}
              </div>
            </div>

            {/* Prénom / الاسم */}
            <div className="flex items-baseline justify-between gap-2 border-b border-[#DCE5F0] pb-[0.6mm]">
              <div className="min-w-0 truncate">
                <span
                  className={cn(
                    'uppercase tracking-wider text-[#5A6A80] font-semibold',
                    isPrint ? 'text-[4.4pt]' : 'text-[8.5px]'
                  )}
                >
                  Prénom ·{' '}
                </span>
                <strong
                  className={cn(
                    'font-bold text-[#0A1E3D]',
                    isPrint ? 'text-[6.3pt]' : 'text-[12px]'
                  )}
                >
                  {firstName}
                </strong>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className={cn(
                  'shrink-0 font-bold text-[#12386E]',
                  isPrint ? 'text-[6pt]' : 'text-[11px]'
                )}
              >
                <span className="font-normal text-[#5A6A80]">الاسم : </span>
                {student.first_name_ar || '—'}
              </div>
            </div>

            {/* CNE & CNIE Security Strip */}
            <div className={cn('grid grid-cols-2', isPrint ? 'gap-[1.4mm] pt-[0.4mm]' : 'gap-2 pt-0.5')}>
              <div
                className={cn(
                  'rounded border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between gap-1',
                  isPrint ? 'px-[1.4mm] py-[0.6mm]' : 'px-2 py-1'
                )}
              >
                <span
                  className={cn(
                    'font-bold uppercase tracking-wider text-[#5A6A80]',
                    isPrint ? 'text-[4.2pt]' : 'text-[8px]'
                  )}
                >
                  CNE
                </span>
                <strong
                  className={cn(
                    'font-mono font-extrabold text-[#0A1E3D] truncate',
                    isPrint ? 'text-[5.6pt]' : 'text-[10.5px]'
                  )}
                >
                  {student.cne}
                </strong>
              </div>

              <div
                className={cn(
                  'rounded border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between gap-1',
                  isPrint ? 'px-[1.4mm] py-[0.6mm]' : 'px-2 py-1'
                )}
              >
                <span
                  className={cn(
                    'font-bold uppercase tracking-wider text-[#5A6A80]',
                    isPrint ? 'text-[4.2pt]' : 'text-[8px]'
                  )}
                >
                  CNIE
                </span>
                <strong
                  className={cn(
                    'font-mono font-extrabold text-[#0A1E3D] truncate',
                    isPrint ? 'text-[5.6pt]' : 'text-[10.5px]'
                  )}
                >
                  {student.cin || '—'}
                </strong>
              </div>
            </div>
          </div>

          {/* Academic Filière + 1st Enrollment Pills */}
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border border-[#1E6B66]/45 bg-[#F0F9F8] font-bold text-[#145550] truncate max-w-[62%]',
                isPrint ? 'px-[1.6mm] py-[0.45mm] text-[4.6pt]' : 'px-2.5 py-0.5 text-[9px]'
              )}
            >
              {student.filiere}
              {student.sub_group ? ` · ${student.sub_group}` : student.group ? ` · ${student.group}` : ''}
            </span>
            <span
              className={cn(
                'shrink-0 rounded-full border border-[#C88A1B]/55 bg-[#FFFBF2] font-bold text-[#85540E]',
                isPrint ? 'px-[1.6mm] py-[0.45mm] text-[4.6pt]' : 'px-2.5 py-0.5 text-[9px]'
              )}
            >
              1re inscr. : {firstYear}
            </span>
          </div>

          {/* Official Direction Signature & Stamp Footer */}
          <div className="flex items-end justify-between gap-2 border-t border-[#DCE5F0] pt-[0.6mm]">
            <div className={cn('leading-tight text-[#4B596E]', isPrint ? 'text-[4.2pt]' : 'text-[8px]')}>
              <div className="font-extrabold text-[#0D2A54] tracking-wide">ENCG Fès · USMBA</div>
              <div>Route d’Immouzer, B.P. A81 — Fès</div>
              <div className="text-[#8A6216] font-semibold">Loi 53-05 · Titre Officiel</div>
            </div>

            <div className={cn('flex items-center shrink-0', isPrint ? 'gap-[1.2mm]' : 'gap-2')}>
              {directorStamp?.stamp_url ? (
                <img
                  src={directorStamp.stamp_url}
                  alt="Cachet officiel"
                  className={cn('object-contain opacity-90', isPrint ? 'h-[6.8mm] w-[6.8mm]' : 'h-11 w-11')}
                />
              ) : (
                <div
                  className={cn(
                    'rounded-full border border-dashed border-[#133A72]/50 bg-[#133A72]/5 flex items-center justify-center text-center font-extrabold uppercase text-[#133A72]/80 leading-none',
                    isPrint ? 'h-[6.2mm] w-[6.2mm] text-[3pt]' : 'h-10 w-10 text-[5.5px] p-0.5'
                  )}
                >
                  USMBA ENCG
                </div>
              )}

              <div className="text-center leading-none">
                <div
                  className={cn(
                    'italic font-semibold text-[#12386E]',
                    isPrint ? 'text-[4.5pt]' : 'text-[8.5px]'
                  )}
                >
                  {directorTitle}
                </div>
                {directorStamp?.signature_url ? (
                  <img
                    src={directorStamp.signature_url}
                    alt="Signature Directeur"
                    className={cn('w-auto mx-auto object-contain my-[0.4mm]', isPrint ? 'h-[3.2mm]' : 'h-5')}
                  />
                ) : (
                  <div
                    className={cn(
                      'font-serif italic text-[#4B596E]/75 my-[0.4mm]',
                      isPrint ? 'text-[4.4pt]' : 'text-[8px]'
                    )}
                  >
                    Direction ENCG
                  </div>
                )}
                <div
                  className={cn(
                    'font-extrabold uppercase tracking-tight text-[#0A1E3D]',
                    isPrint ? 'text-[4.6pt]' : 'text-[8.5px]'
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
 * VERSO — Royal Fassi Zellige Official 7-Cell Academic Stamp Grid (3 AP + 4 DENCG)
 * Exact ISO CR80 proportion (85.6 × 54 mm). Print-proof vector SVG color layers.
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
        'encg-pvc-card relative overflow-hidden flex flex-col justify-between select-none font-sans bg-white text-[#0A1E3D]',
        isPrint
          ? 'rounded-none'
          : 'rounded-2xl border border-slate-300/90 shadow-[0_22px_48px_-20px_rgba(10,30,61,0.38)] w-full max-w-[476px] aspect-[856/540]',
        className
      )}
      style={
        isPrint
          ? {
              width: '85.6mm',
              height: '54mm',
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }
          : {
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }
      }
    >
      {/* Print-proof SVG Art Background */}
      <ZelligeCardCanvas side="verso" />

      {/* Top Ceramic Frieze Spacer (21/540 ≈ 3.9%) */}
      <div className="relative z-10 shrink-0" style={{ height: '3.9%' }} />

      {/* Royal Bleu de Fès Verso Header (51/540 ≈ 9.4%) */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between text-white',
          isPrint ? 'px-[2.8mm]' : 'px-4'
        )}
        style={{ height: '9.4%' }}
      >
        <span
          className={cn(
            'font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5',
            isPrint ? 'text-[5.2pt]' : 'text-[9.5px]'
          )}
        >
          <KhatamStar size={isPrint ? 7 : 10} className="text-[#F4D37E]" />
          <span>Suivi des Inscriptions Annuelles</span>
        </span>

        <span
          className={cn(
            'font-mono font-bold text-[#F4D37E]',
            isPrint ? 'text-[5pt]' : 'text-[9.5px]'
          )}
        >
          CNE : {student.cne}
        </span>
      </div>

      {/* Official 7-Cell Stamp Grid (3 AP + 4 DENCG) */}
      <div
        className={cn(
          'relative z-10 flex-1 flex flex-col justify-center',
          isPrint ? 'px-[3.4mm] py-[1.4mm] gap-[1.8mm]' : 'px-5 py-3 gap-3'
        )}
      >
        {/* Row 1: Filières AP (3 dynamic cells) */}
        <div className={cn('flex items-center', isPrint ? 'gap-[1.8mm]' : 'gap-2.5')}>
          <div
            className={cn(
              'shrink-0 leading-tight font-extrabold text-[#0D2A54]',
              isPrint ? 'w-[15.0mm] text-[5.2pt]' : 'w-[82px] text-[10px]'
            )}
          >
            Filières AP
            <span className="block font-semibold text-[#5A6A80] text-[0.78em]">1A – 2A</span>
          </div>
          <div className="grid grid-cols-3 flex-1 border-[1.2px] border-[#12386E] bg-white rounded-[4px] overflow-hidden shadow-xs">
            {[0, 1, 2].map((idx) => {
              const cell = apCells[idx]
              return (
                <div
                  key={idx}
                  className={cn(
                    idx < 2 && 'border-r border-[#12386E]/75',
                    'flex flex-col items-center justify-center text-center px-1',
                    isPrint ? 'h-[12.2mm] text-[4.8pt]' : 'h-[58px] text-[9px]',
                    cell ? 'bg-[#EFF5FC]' : 'bg-white'
                  )}
                >
                  {cell ? (
                    <>
                      <span className="font-extrabold text-[#0A1E3D]">{cell.year}</span>
                      <span className="font-bold text-[#1E6B66] leading-tight truncate max-w-full">
                        {cell.level}
                      </span>
                      {cell.group && (
                        <span className="font-semibold text-[#4B596E] truncate max-w-full">
                          {cell.group}
                        </span>
                      )}
                    </>
                  ) : (
                    <span
                      className={cn(
                        'uppercase tracking-widest text-[#64748B]/65 font-bold',
                        isPrint ? 'text-[3.4pt]' : 'text-[7px]'
                      )}
                    >
                      Cachet AP
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Row 2: Filières DENCG (4 dynamic cells) */}
        <div className={cn('flex items-center', isPrint ? 'gap-[1.8mm]' : 'gap-2.5')}>
          <div
            className={cn(
              'shrink-0 leading-tight font-extrabold text-[#0D2A54]',
              isPrint ? 'w-[15.0mm] text-[5.2pt]' : 'w-[82px] text-[10px]'
            )}
          >
            Filières DENCG
            <span className="block font-semibold text-[#5A6A80] text-[0.78em]">3A – 5A</span>
          </div>
          <div className="grid grid-cols-4 flex-1 border-[1.2px] border-[#12386E] bg-white rounded-[4px] overflow-hidden shadow-xs">
            {[0, 1, 2, 3].map((idx) => {
              const cell = dencgCells[idx]
              return (
                <div
                  key={idx}
                  className={cn(
                    idx < 3 && 'border-r border-[#12386E]/75',
                    'flex flex-col items-center justify-center text-center px-0.5',
                    isPrint ? 'h-[12.2mm] text-[4.6pt]' : 'h-[58px] text-[8.5px]',
                    cell ? 'bg-[#EFF8F6]' : 'bg-white'
                  )}
                >
                  {cell ? (
                    <>
                      <span className="font-extrabold text-[#0A1E3D]">{cell.year}</span>
                      {cell.filiere && (
                        <span className="font-bold text-[#12386E] truncate max-w-full">
                          {cell.filiere}
                        </span>
                      )}
                      <span className="font-semibold text-[#1E6B66] truncate max-w-full">
                        {cell.level}
                      </span>
                    </>
                  ) : (
                    <span
                      className={cn(
                        'uppercase tracking-widest text-[#64748B]/65 font-bold',
                        isPrint ? 'text-[3.2pt]' : 'text-[6.5px]'
                      )}
                    >
                      DENCG
                    </span>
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
          'relative z-10 shrink-0 flex items-center justify-between text-[#4B596E]',
          isPrint ? 'px-[3.4mm] pb-[1.2mm] text-[4.8pt]' : 'px-5 pb-1.5 text-[9px]'
        )}
      >
        <span className="font-extrabold text-[#0A1E3D]">VA : TAFEM / CNAEM</span>
        <span className="font-mono font-semibold text-[#12386E]">N° {cardNumber}</span>
        <span className="font-semibold">Validité : {expiryLabel}</span>
      </div>

      {/* Deep Bleu de Fès Bottom Institutional Strip (54/540 = 10%) */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between text-white',
          isPrint ? 'px-[2.8mm] pb-[1.1mm] text-[4.8pt]' : 'px-4 pb-1.5 text-[9px]'
        )}
        style={{ height: '10%' }}
      >
        <span className="font-bold tracking-wide text-[#F4D37E]">www.encg.usmba.ac.ma</span>
        <span className="text-slate-200/90">Carte strictement personnelle · Conformité CNDP 09-08</span>
      </div>
    </div>
  )
}
