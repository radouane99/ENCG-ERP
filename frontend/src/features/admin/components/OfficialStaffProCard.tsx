import { createElement, useMemo } from 'react'
import QRCode from 'react-qr-code'
import { KhatamStar } from '@shared/components/layout/FassiZelligeMotifs'
import { cn } from '@shared/lib/utils'
import type { OfficialCardStamp } from '@features/students/components/OfficialEncgStudentCard'
import { buildStaffCardArt } from './staffCardArt'

export interface StaffProCardData {
  id: string
  card_number: string
  last_name: string
  first_name: string
  full_name_ar?: string
  cin: string
  som_number: string
  cadre: string
  cadre_ar?: string
  service: string
  workplace: string
  valid_until: string
  photo_url?: string | null
  status?: 'active' | 'suspended' | 'revoked' | 'expired'
  email?: string
}

interface StaffProCardProps {
  staff: StaffProCardData
  directorStamp?: OfficialCardStamp | null
  size?: 'display' | 'print'
  className?: string
}

const CODE128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
]

function Code128Barcode({ value, className }: { value: string; className?: string }) {
  const { rects, totalW } = useMemo(() => {
    const clean = (value || 'ENCG-PRO').replace(/[^\x20-\x7E]/g, '') || 'ENCG-PRO'
    const codes = [104]
    let checksum = 104
    for (let i = 0; i < clean.length; i++) {
      const val = clean.charCodeAt(i) - 32
      codes.push(val)
      checksum += val * (i + 1)
    }
    codes.push(checksum % 103, 106)

    let x = 4
    const bars: Array<{ x: number; w: number }> = []
    for (const code of codes) {
      const p = CODE128_PATTERNS[code] || ''
      for (let j = 0; j < p.length; j++) {
        const w = Number(p[j])
        if (j % 2 === 0) bars.push({ x, w })
        x += w
      }
    }
    return { rects: bars, totalW: x + 4 }
  }, [value])

  return (
    <svg
      aria-label={`Code-barres ${value}`}
      viewBox={`0 0 ${totalW} 22`}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="0" y="0" width={totalW} height="22" fill="#FFFFFF" />
      {rects.map((b, i) => (
        <rect key={i} x={b.x} y="0" width={b.w} height="22" fill="#0B1F3F" />
      ))}
    </svg>
  )
}

function DefaultOfficialSeal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#FFFFFF" stroke="#133A72" strokeWidth="2.6" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="#133A72" strokeWidth="1" strokeDasharray="3 2" />
      <circle cx="60" cy="60" r="35" fill="none" stroke="#C88A1B" strokeWidth="1.2" />
      <text x="60" y="21" textAnchor="middle" fontSize="8.2" fontWeight="bold" fill="#133A72" letterSpacing="1.2">ROYAUME DU MAROC</text>
      <text x="60" y="57" textAnchor="middle" fontSize="11.5" fontWeight="bold" fill="#133A72" letterSpacing="0.8">ENCG FÈS</text>
      <text x="60" y="69" textAnchor="middle" fontSize="7.6" fontWeight="bold" fill="#C88A1B" letterSpacing="1.1">DIRECTION</text>
      <text x="60" y="103" textAnchor="middle" fontSize="8.2" fontWeight="bold" fill="#133A72" letterSpacing="1.4">USMBA · FÈS</text>
    </svg>
  )
}

function DefaultDirectorSignature({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 44" className={className} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M12,31 C22,10 30,8 34,26 C37,37 44,12 56,16 C64,19 60,31 70,29 C82,26 88,12 96,17 C103,21 98,30 112,26 C125,22 135,14 146,19 C153,22 158,28 168,23"
        fill="none"
        stroke="#0B1F3F"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M24,35 C58,32 104,31 158,34" fill="none" stroke="#133A72" strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.75" />
    </svg>
  )
}

function StaffCardCanvas({ side }: { side: 'recto' | 'verso' }) {
  const primitives = useMemo(() => buildStaffCardArt(side), [side])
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

export function OfficialStaffCardRecto({
  staff,
  directorStamp,
  size = 'display',
  className,
}: StaffProCardProps) {
  const isPrint = size === 'print'
  const fullName = `${(staff.last_name || '').toUpperCase()} ${(staff.first_name || '').toUpperCase()}`.trim() || 'NOM PRÉNOM'
  const initials = `${(staff.last_name || 'A').charAt(0)}${(staff.first_name || 'P').charAt(0)}`.toUpperCase()
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://encg.usmba.ac.ma'
  const qrPayload = `${origin}/verify/${encodeURIComponent(staff.card_number)}?som=${encodeURIComponent(staff.som_number || 'NA')}`
  const directorTitle = directorStamp?.director_title || 'Le Directeur'
  const directorName = directorStamp?.director_name || 'Pr. EDDAKIR ABDELLATIF'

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
          ? { width: '85.6mm', height: '54mm', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }
          : { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }
      }
    >
      <StaffCardCanvas side="recto" />

      {/* Top Crest Band (0..100/540 = 18.5%): Transparent MESRSI PNG + ENCG Fes USMBA */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between gap-2',
          isPrint ? 'pl-[12.0mm] pr-[2.8mm]' : 'pl-[64px] pr-4'
        )}
        style={{ height: '18.5%' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/logo-mesrsi.png"
            alt="Royaume du Maroc · MESRSI"
            className={cn('w-auto object-contain shrink-0', isPrint ? 'h-[8.2mm]' : 'h-11')}
          />
          <div className="min-w-0 leading-[1.15]">
            <div className={cn('font-bold uppercase tracking-wider text-[#9A6E1B] whitespace-nowrap', isPrint ? 'text-[3.1pt]' : 'text-[6px]')}>
              Royaume du Maroc · MESRSI
            </div>
            <div className={cn('font-extrabold text-[#0B1F3F]', isPrint ? 'text-[3.2pt]' : 'text-[6.8px]')}>
              Ministère de l’Enseignement Supérieur,
              <br />
              de la Recherche Scientifique et de l’Innovation
            </div>
          </div>
        </div>

        <img
          src="/logo-encg.png"
          alt="ENCG Fès USMBA"
          className={cn('w-auto object-contain shrink-0', isPrint ? 'h-[6.2mm]' : 'h-9')}
        />
      </div>

      {/* Royal Bleu de Fes Title Ribbon (100..139/540 ≈ 7.2%) */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between text-white',
          isPrint ? 'px-[2.8mm]' : 'px-4'
        )}
        style={{ height: '7.2%' }}
      >
        <div className="flex items-center gap-1.5">
          <KhatamStar size={isPrint ? 5.5 : 8.5} className="text-[#F4D37E]" />
          <span className={cn('font-extrabold uppercase tracking-[0.14em]', isPrint ? 'text-[5.0pt]' : 'text-[9.5px]')}>
            Carte Professionnelle
          </span>
        </div>

        <span className={cn('font-mono font-bold text-[#F4D37E] tracking-wider', isPrint ? 'text-[4.6pt]' : 'text-[8.5px]')}>
          {staff.card_number}
        </span>

        <span lang="ar" dir="rtl" className={cn('font-bold text-white', isPrint ? 'text-[5.5pt]' : 'text-[10.5px]')}>
          البطاقة المهنية
        </span>
      </div>

      {/* Body: Left Biometric Pillar + Right Identity Panel */}
      <div
        className={cn(
          'relative z-10 flex flex-1 min-h-0 items-stretch',
          isPrint ? 'px-[2.6mm] pt-[1.8mm] pb-[2.8mm] gap-[2.8mm]' : 'px-3.5 pt-2.5 pb-4 gap-3.5'
        )}
      >
        {/* Left Bleu de Fes Biometric Column */}
        <div
          className={cn(
            'shrink-0 flex flex-col items-center justify-between',
            isPrint ? 'w-[16.4mm] py-[1.2mm] px-[1.1mm]' : 'w-[90px] py-1.5 px-1.5'
          )}
        >
          <div
            className={cn(
              'overflow-hidden rounded-[4px] border-[1.5px] border-[#DFA642] bg-white flex items-center justify-center shadow-inner',
              isPrint ? 'w-[14.2mm] h-[18.3mm]' : 'w-[78px] aspect-[7/9]'
            )}
          >
            {staff.photo_url ? (
              <img
                src={staff.photo_url}
                alt={fullName}
                className="h-full w-full object-cover object-[50%_20%]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center text-[#0B1F3F]">
                <span className={cn('font-extrabold', isPrint ? 'text-[9pt]' : 'text-lg')}>{initials}</span>
                <span className={cn('uppercase text-slate-500 font-semibold', isPrint ? 'text-[3.4pt]' : 'text-[7px]')}>
                  35 × 45
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center">
            <div className={cn('rounded-[3px] bg-white border border-[#DFA642]/80', isPrint ? 'p-[0.6mm]' : 'p-1')}>
              <QRCode value={qrPayload} size={isPrint ? 33 : 50} level="M" />
            </div>
            <span
              className={cn(
                'font-mono font-bold uppercase tracking-wider text-[#F4D37E]',
                isPrint ? 'text-[3.1pt] mt-[0.5mm]' : 'text-[6.2px] mt-1'
              )}
            >
              SOM · {staff.som_number || '—'}
            </span>
          </div>
        </div>

        {/* Right Identity Fields (inside double hairline frame) */}
        <div className={cn('flex-1 min-w-0 flex flex-col justify-between', isPrint ? 'py-[1.1mm] pr-[1.8mm] pl-[0.6mm]' : 'py-2 pr-3.5 pl-1')}>
          <div className={cn(isPrint ? 'space-y-[0.75mm]' : 'space-y-1')}>
            {/* Nom & Prenom */}
            <div className="border-b border-[#DCE5F0] pb-[0.5mm] flex items-baseline justify-between gap-2">
              <div className="min-w-0 truncate">
                <div className={cn('uppercase tracking-wider text-slate-500 font-semibold', isPrint ? 'text-[3.7pt]' : 'text-[7px]')}>
                  Nom &amp; Prénom
                </div>
                <div className={cn('font-extrabold text-[#0A1E3D] truncate', isPrint ? 'text-[6.2pt]' : 'text-[11.5px]')}>
                  {fullName}
                </div>
              </div>
              {staff.full_name_ar && (
                <div dir="rtl" lang="ar" className={cn('shrink-0 font-bold text-[#0B1F3F]', isPrint ? 'text-[5.6pt]' : 'text-[10.5px]')}>
                  {staff.full_name_ar}
                </div>
              )}
            </div>

            {/* Cadre / Grade */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className={cn('uppercase tracking-wider text-slate-500 font-semibold block', isPrint ? 'text-[3.7pt]' : 'text-[7px]')}>
                  Cadre / Grade (الإطار)
                </span>
                <span
                  className={cn(
                    'inline-block rounded-md border border-[#006233]/35 bg-[#F0F9F4] font-bold text-[#006233] truncate max-w-full',
                    isPrint ? 'px-[1.4mm] py-[0.3mm] text-[4.6pt]' : 'px-2 py-0.5 text-[9px]'
                  )}
                >
                  {staff.cadre || 'Administrateur'}
                </span>
              </div>
              {staff.cadre_ar && (
                <span
                  dir="rtl"
                  lang="ar"
                  className={cn(
                    'shrink-0 rounded-md border border-[#006233]/35 bg-[#F0F9F4] font-bold text-[#006233]',
                    isPrint ? 'px-[1.4mm] py-[0.3mm] text-[4.6pt]' : 'px-2 py-0.5 text-[9px]'
                  )}
                >
                  {staff.cadre_ar}
                </span>
              )}
            </div>

            {/* CIN & SOM (DRPP) */}
            <div className={cn('grid grid-cols-2', isPrint ? 'gap-[1.3mm]' : 'gap-2')}>
              <div className={cn('rounded border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between', isPrint ? 'px-[1.2mm] py-[0.45mm]' : 'px-2 py-0.5')}>
                <span className={cn('font-bold uppercase text-slate-500', isPrint ? 'text-[3.9pt]' : 'text-[7.5px]')}>C.I.N</span>
                <strong className={cn('font-mono font-extrabold text-[#0A1E3D]', isPrint ? 'text-[5.2pt]' : 'text-[9.5px]')}>
                  {staff.cin || '—'}
                </strong>
              </div>
              <div className={cn('rounded border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between', isPrint ? 'px-[1.2mm] py-[0.45mm]' : 'px-2 py-0.5')}>
                <span className={cn('font-bold uppercase text-slate-500', isPrint ? 'text-[3.9pt]' : 'text-[7.5px]')}>SOM / DRPP</span>
                <strong className={cn('font-mono font-extrabold text-[#C1272D]', isPrint ? 'text-[5.2pt]' : 'text-[9.5px]')}>
                  {staff.som_number || '—'}
                </strong>
              </div>
            </div>

            {/* Service & Lieu de travail */}
            <div className={cn('leading-tight', isPrint ? 'text-[4.1pt]' : 'text-[8px]')}>
              <div>
                <span className="font-semibold text-slate-500">Service : </span>
                <span className="font-bold text-[#0A1E3D]">{staff.service || 'Administration Générale'}</span>
              </div>
              <div className="truncate">
                <span className="font-semibold text-slate-500">Affectation : </span>
                <span className="font-bold text-[#133A72]">{staff.workplace || 'ENCG Fès — USMBA'}</span>
              </div>
            </div>
          </div>

          {/* Bottom Validity + CNDP 09-08 + Director Stamp */}
          <div className="flex items-end justify-between gap-2 border-t border-[#DCE5F0] pt-[0.5mm]">
            <div className={cn('leading-tight text-slate-500', isPrint ? 'text-[3.8pt]' : 'text-[7.2px]')}>
              <div className="font-bold text-[#0B1F3F]">Validité : {staff.valid_until || '31/12/2027'}</div>
              <div className="text-[#006233] font-semibold">Loi 09-08 · CNDP · Loi 53-05</div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {directorStamp?.stamp_url ? (
                <img
                  src={directorStamp.stamp_url}
                  alt="Cachet officiel"
                  className={cn('object-contain opacity-90', isPrint ? 'h-[5.8mm] w-[5.8mm]' : 'h-8 w-8')}
                />
              ) : (
                <DefaultOfficialSeal className={cn('shrink-0', isPrint ? 'h-[6.0mm] w-[6.0mm]' : 'h-8 w-8')} />
              )}
              <div className="text-center leading-none">
                <div className={cn('font-serif italic font-semibold text-[#133A72]', isPrint ? 'text-[4.3pt]' : 'text-[8px]')}>
                  {directorTitle}
                </div>
                {directorStamp?.signature_url ? (
                  <img
                    src={directorStamp.signature_url}
                    alt="Signature"
                    className={cn('w-auto mx-auto object-contain my-[0.25mm]', isPrint ? 'h-[2.6mm]' : 'h-3.5')}
                  />
                ) : (
                  <DefaultDirectorSignature className={cn('w-auto mx-auto my-[0.2mm]', isPrint ? 'h-[2.6mm]' : 'h-3.5')} />
                )}
                <div className={cn('font-extrabold uppercase text-[#0A1E3D]', isPrint ? 'text-[4.1pt]' : 'text-[7.5px]')}>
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

export function OfficialStaffCardVerso({
  staff,
  size = 'display',
  className,
}: StaffProCardProps) {
  const isPrint = size === 'print'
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
          ? { width: '85.6mm', height: '54mm', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }
          : { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }
      }
    >
      <StaffCardCanvas side="verso" />

      {/* Center Official Bilingual State Legal Notice + CNDP Loi 09-08 Clause */}
      <div
        className={cn(
          'relative z-10 flex-1 flex flex-col items-center justify-center text-center',
          isPrint ? 'px-[8mm] py-[2.2mm] gap-[1.2mm]' : 'px-9 py-3 gap-2'
        )}
      >
        <div className="flex items-center justify-center gap-3">
          <img src="/logo-mesrsi.png" alt="MESRSI" className={cn('w-auto object-contain', isPrint ? 'h-[7.2mm]' : 'h-10')} />
          <img src="/logo-encg.png" alt="ENCG Fès" className={cn('w-auto object-contain', isPrint ? 'h-[5.8mm]' : 'h-8')} />
        </div>

        <p
          dir="rtl"
          lang="ar"
          className={cn('font-bold text-[#0B1F3F] leading-snug', isPrint ? 'text-[5.2pt]' : 'text-[10px]')}
        >
          يرجى من السلطات المدنية وأعوان القوة العمومية تقديم يد المساعدة لحامل هذه البطاقة في كل ما يتعلق بمزاولة مهامه.
        </p>

        <p className={cn('font-semibold text-slate-700 leading-snug max-w-[92%]', isPrint ? 'text-[4.4pt]' : 'text-[8.5px]')}>
          Les autorités civiles et les agents de la force publique sont priés de prêter aide et assistance au titulaire de la présente carte dans l’exercice de ses fonctions.
        </p>

        {/* Dedicated Loi 09-08 (CNDP) Personal Data Protection Box */}
        <div
          className={cn(
            'w-full max-w-[92%] rounded-lg border border-[#006233]/25 bg-[#F4FAF6]/90 text-left',
            isPrint ? 'px-[2mm] py-[1mm]' : 'px-3 py-1.5'
          )}
        >
          <div className={cn('flex items-center justify-between gap-2 font-extrabold uppercase tracking-wider text-[#006233]', isPrint ? 'text-[3.8pt]' : 'text-[7.2px]')}>
            <span>Protection des Données · Loi 09-08 (CNDP)</span>
            <span dir="rtl" lang="ar">حماية المعطيات الشخصية</span>
          </div>
          <p className={cn('text-slate-600 leading-tight mt-[0.3mm]', isPrint ? 'text-[3.6pt]' : 'text-[6.8px]')}>
            Conformément à la Loi 09-08, les données personnelles figurant sur ce titre sont strictement réservées à l’identification professionnelle et ne peuvent être utilisées à d’autres fins sans autorisation.
          </p>
          <p dir="rtl" lang="ar" className={cn('font-bold text-[#006233] leading-tight mt-[0.3mm] text-right', isPrint ? 'text-[3.8pt]' : 'text-[7.2px]')}>
            تُستعمل هذه المعطيات حصرياً للتعريف المهني طبقاً للقانون رقم 09-08 المتعلق بحماية المعطيات الشخصية.
          </p>
        </div>

        <div className="flex flex-col items-center gap-[0.5mm]">
          <div className={cn('font-mono font-bold text-[#133A72]', isPrint ? 'text-[4.1pt]' : 'text-[7.8px]')}>
            N° {staff.card_number} · SOM {staff.som_number || '—'} · CIN {staff.cin || '—'}
          </div>
          <Code128Barcode
            value={staff.som_number || staff.card_number}
            className={cn('w-auto', isPrint ? 'h-[3.4mm]' : 'h-5')}
          />
          <div className={cn('text-slate-500', isPrint ? 'text-[3.2pt]' : 'text-[6.2px]')}>
            En cas de perte, prière de restituer à l’ENCG Fès — Route d’Immouzer, B.P. A81
          </div>
        </div>
      </div>

      {/* Bottom Navy Institutional Strip */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between text-white',
          isPrint ? 'pl-[12.5mm] pr-[3.5mm] text-[4.4pt]' : 'pl-[68px] pr-5 text-[8px]'
        )}
        style={{ height: '10.4%' }}
      >
        <span className="font-bold text-[#DFA642]">ENCG Fès · USMBA</span>
        <span className="text-slate-200">Loi 09-08 (CNDP) · www.encg.usmba.ac.ma</span>
      </div>
    </div>
  )
}
