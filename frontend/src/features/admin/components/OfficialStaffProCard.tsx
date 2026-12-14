import { createElement, useMemo } from 'react'
import QRCode from 'react-qr-code'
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
}

interface StaffProCardProps {
  staff: StaffProCardData
  directorStamp?: OfficialCardStamp | null
  size?: 'display' | 'print'
  className?: string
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
  const qrPayload = `ENCG-FES|PRO|${staff.card_number}|SOM:${staff.som_number || 'NA'}|CIN:${staff.cin || 'NA'}`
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

      {/* Top Official Ministry + ENCG Header (0..106/540 ≈ 19.6%) */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between gap-2',
          isPrint ? 'pl-[11.5mm] pr-[2.8mm]' : 'pl-[62px] pr-4'
        )}
        style={{ height: '19.6%' }}
      >
        {/* MESRSI Coat of Arms Logo + French/Arabic Title */}
        <div className="flex items-center gap-1.5 min-w-0">
          <img
            src="/logo-mesrsi.jpg"
            alt="MESRSI Maroc"
            className={cn('w-auto object-contain shrink-0 rounded-xs bg-white', isPrint ? 'h-[7.4mm]' : 'h-10')}
          />
          <div className="min-w-0 leading-tight">
            <div className={cn('font-extrabold uppercase tracking-wider text-[#0B1F3F]', isPrint ? 'text-[5.2pt]' : 'text-[9.5px]')}>
              Carte Professionnelle
            </div>
            <div lang="ar" dir="rtl" className={cn('font-bold text-[#006233]', isPrint ? 'text-[5pt]' : 'text-[9.5px]')}>
              البطاقة المهنية
            </div>
            <div className={cn('font-mono font-bold text-[#C1272D]', isPrint ? 'text-[4pt]' : 'text-[7.5px]')}>
              {staff.card_number}
            </div>
          </div>
        </div>

        {/* ENCG Fes USMBA Logo */}
        <img
          src="/logo-encg.png"
          alt="ENCG Fès USMBA"
          className={cn('w-auto object-contain shrink-0', isPrint ? 'h-[6.6mm]' : 'h-9')}
        />
      </div>

      {/* Body: Left Biometric Pillar + Right State Identity */}
      <div
        className={cn(
          'relative z-10 flex flex-1 min-h-0 items-stretch',
          isPrint ? 'px-[2.6mm] pt-[2.2mm] pb-[2.4mm] gap-[2.8mm]' : 'px-3.5 pt-3 pb-3.5 gap-3.5'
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
              <QRCode value={qrPayload} size={isPrint ? 34 : 52} level="M" />
            </div>
            <span
              className={cn(
                'font-mono font-bold uppercase tracking-wider text-[#F4D37E]',
                isPrint ? 'text-[3.2pt] mt-[0.5mm]' : 'text-[6.5px] mt-1'
              )}
            >
              SOM · {staff.som_number || '—'}
            </span>
          </div>
        </div>

        {/* Right Identity Fields */}
        <div className="flex-1 min-w-0 flex flex-col justify-between py-[0.5mm] pr-1">
          <div className={cn(isPrint ? 'space-y-[0.9mm]' : 'space-y-1.5')}>
            {/* Nom & Prenom */}
            <div className="border-b border-slate-200 pb-[0.6mm] flex items-baseline justify-between gap-2">
              <div className="min-w-0 truncate">
                <div className={cn('uppercase tracking-wider text-slate-500 font-semibold', isPrint ? 'text-[3.8pt]' : 'text-[7.5px]')}>
                  Nom &amp; Prénom
                </div>
                <div className={cn('font-extrabold text-[#0A1E3D] truncate', isPrint ? 'text-[6.4pt]' : 'text-[12px]')}>
                  {fullName}
                </div>
              </div>
              {staff.full_name_ar && (
                <div dir="rtl" lang="ar" className={cn('shrink-0 font-bold text-[#0B1F3F]', isPrint ? 'text-[5.8pt]' : 'text-[11px]')}>
                  {staff.full_name_ar}
                </div>
              )}
            </div>

            {/* Cadre / Grade */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className={cn('uppercase tracking-wider text-slate-500 font-semibold block', isPrint ? 'text-[3.8pt]' : 'text-[7.5px]')}>
                  Cadre / Grade (الإطار)
                </span>
                <span
                  className={cn(
                    'inline-block rounded-md border border-[#006233]/35 bg-[#F0F9F4] font-bold text-[#006233] truncate max-w-full',
                    isPrint ? 'px-[1.5mm] py-[0.35mm] text-[4.8pt]' : 'px-2 py-0.5 text-[9.5px]'
                  )}
                >
                  {staff.cadre || 'Administrateur'}
                </span>
              </div>
              {staff.cadre_ar && (
                <span dir="rtl" lang="ar" className={cn('shrink-0 font-bold text-[#006233]', isPrint ? 'text-[4.8pt]' : 'text-[9.5px]')}>
                  {staff.cadre_ar}
                </span>
              )}
            </div>

            {/* CIN & SOM (DRPP) */}
            <div className={cn('grid grid-cols-2', isPrint ? 'gap-[1.4mm]' : 'gap-2')}>
              <div className={cn('rounded border border-slate-200 bg-slate-50 flex items-center justify-between', isPrint ? 'px-[1.3mm] py-[0.55mm]' : 'px-2 py-1')}>
                <span className={cn('font-bold uppercase text-slate-500', isPrint ? 'text-[4pt]' : 'text-[8px]')}>C.I.N</span>
                <strong className={cn('font-mono font-extrabold text-[#0A1E3D]', isPrint ? 'text-[5.4pt]' : 'text-[10px]')}>
                  {staff.cin || '—'}
                </strong>
              </div>
              <div className={cn('rounded border border-slate-200 bg-slate-50 flex items-center justify-between', isPrint ? 'px-[1.3mm] py-[0.55mm]' : 'px-2 py-1')}>
                <span className={cn('font-bold uppercase text-slate-500', isPrint ? 'text-[4pt]' : 'text-[8px]')}>SOM / DRPP</span>
                <strong className={cn('font-mono font-extrabold text-[#C1272D]', isPrint ? 'text-[5.4pt]' : 'text-[10px]')}>
                  {staff.som_number || '—'}
                </strong>
              </div>
            </div>

            {/* Service & Lieu de travail */}
            <div className={cn('leading-tight', isPrint ? 'text-[4.3pt]' : 'text-[8.5px]')}>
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

          {/* Bottom Validity & Director Stamp */}
          <div className="flex items-end justify-between gap-2 border-t border-slate-200 pt-[0.6mm]">
            <div className={cn('leading-tight text-slate-500', isPrint ? 'text-[4pt]' : 'text-[7.5px]')}>
              <div className="font-bold text-[#0B1F3F]">Ministère de l’Enseignement Supérieur</div>
              <div>Validité : <strong className="text-[#0A1E3D]">{staff.valid_until || '31/12/2027'}</strong></div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {directorStamp?.stamp_url ? (
                <img
                  src={directorStamp.stamp_url}
                  alt="Cachet officiel"
                  className={cn('object-contain opacity-90', isPrint ? 'h-[6.2mm] w-[6.2mm]' : 'h-9 w-9')}
                />
              ) : (
                <div
                  className={cn(
                    'rounded-full border border-dashed border-[#133A72]/50 bg-[#133A72]/5 flex items-center justify-center text-center font-extrabold uppercase text-[#133A72]/80 leading-none',
                    isPrint ? 'h-[5.8mm] w-[5.8mm] text-[2.8pt]' : 'h-8 w-8 text-[5px]'
                  )}
                >
                  ENCG
                </div>
              )}
              <div className="text-center leading-none">
                <div className={cn('italic font-semibold text-[#133A72]', isPrint ? 'text-[4.2pt]' : 'text-[8px]')}>
                  {directorTitle}
                </div>
                {directorStamp?.signature_url ? (
                  <img
                    src={directorStamp.signature_url}
                    alt="Signature"
                    className={cn('w-auto mx-auto object-contain my-[0.3mm]', isPrint ? 'h-[3mm]' : 'h-4')}
                  />
                ) : (
                  <div className={cn('font-serif italic text-slate-500 my-[0.3mm]', isPrint ? 'text-[4pt]' : 'text-[7.5px]')}>
                    Direction
                  </div>
                )}
                <div className={cn('font-extrabold uppercase text-[#0A1E3D]', isPrint ? 'text-[4.3pt]' : 'text-[8px]')}>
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

      {/* Center Official Bilingual State Legal Notice */}
      <div
        className={cn(
          'relative z-10 flex-1 flex flex-col items-center justify-center text-center',
          isPrint ? 'px-[10mm] py-[3mm] gap-[1.8mm]' : 'px-12 py-4 gap-3'
        )}
      >
        <div className="flex items-center justify-center gap-3">
          <img src="/logo-mesrsi.jpg" alt="MESRSI" className={cn('w-auto object-contain', isPrint ? 'h-[7mm]' : 'h-10')} />
          <img src="/logo-encg.png" alt="ENCG Fès" className={cn('w-auto object-contain', isPrint ? 'h-[6.5mm]' : 'h-9')} />
        </div>

        <p
          dir="rtl"
          lang="ar"
          className={cn('font-bold text-[#0B1F3F] leading-relaxed', isPrint ? 'text-[5.8pt]' : 'text-[11px]')}
        >
          يُرجى من السلطات المدنية وأعوان القوة العمومية تقديم يد المساعدة لحامل هذه البطاقة في كل ما يتعلق بمزاولة مهامه.
        </p>

        <div className="w-24 h-px bg-[#C88A1B]/50" />

        <p className={cn('font-semibold text-slate-700 leading-relaxed', isPrint ? 'text-[5pt]' : 'text-[9.5px]')}>
          Les autorités civiles et les agents de la force publique sont priés de prêter aide et assistance au titulaire de la présente carte dans l’exercice de ses fonctions.
        </p>

        <div className={cn('font-mono font-bold text-[#133A72]', isPrint ? 'text-[4.6pt]' : 'text-[8.5px]')}>
          N° {staff.card_number} · SOM {staff.som_number || '—'} · CIN {staff.cin || '—'}
        </div>
      </div>

      {/* Bottom Navy Institutional Strip */}
      <div
        className={cn(
          'relative z-10 shrink-0 flex items-center justify-between text-white',
          isPrint ? 'pl-[13mm] pr-[3.5mm] text-[4.6pt]' : 'pl-[72px] pr-5 text-[8.5px]'
        )}
        style={{ height: '11.7%' }}
      >
        <span className="font-bold text-[#DFA642]">ENCG Fès · USMBA</span>
        <span className="text-slate-200">Carte strictement personnelle · www.encg.usmba.ac.ma</span>
      </div>
    </div>
  )
}
