import { useId } from 'react'

/**
 * Generates exact SVG polygon points for a traditional Moroccan geometric star
 * (Khatam 8-point or Fassi 12-point rosette).
 */
function starPoints(
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
  rotationDeg = 0
): string {
  const coords: string[] = []
  const total = points * 2
  const offset = (rotationDeg * Math.PI) / 180
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const angle = offset + (i * Math.PI) / points
    const x = cx + r * Math.cos(angle)
    const y = cy + r * Math.sin(angle)
    coords.push(`${x.toFixed(2)},${y.toFixed(2)}`)
  }
  return coords.join(' ')
}

function kiteFacet(
  cx: number,
  cy: number,
  angleDeg: number,
  rInner: number,
  rMid: number,
  rOuter: number,
  halfSpreadDeg: number
): string {
  const a0 = (angleDeg * Math.PI) / 180
  const aL = ((angleDeg - halfSpreadDeg) * Math.PI) / 180
  const aR = ((angleDeg + halfSpreadDeg) * Math.PI) / 180
  const p1 = `${(cx + rInner * Math.cos(a0)).toFixed(2)},${(cy + rInner * Math.sin(a0)).toFixed(2)}`
  const p2 = `${(cx + rMid * Math.cos(aL)).toFixed(2)},${(cy + rMid * Math.sin(aL)).toFixed(2)}`
  const p3 = `${(cx + rOuter * Math.cos(a0)).toFixed(2)},${(cy + rOuter * Math.sin(a0)).toFixed(2)}`
  const p4 = `${(cx + rMid * Math.cos(aR)).toFixed(2)},${(cy + rMid * Math.sin(aR)).toFixed(2)}`
  return `${p1} ${p2} ${p3} ${p4}`
}

function crownFacet(
  cx: number,
  cy: number,
  angleDeg: number,
  rBase: number,
  rTip: number,
  halfSpreadDeg: number
): string {
  const a0 = (angleDeg * Math.PI) / 180
  const aL = ((angleDeg - halfSpreadDeg) * Math.PI) / 180
  const aR = ((angleDeg + halfSpreadDeg) * Math.PI) / 180
  const rMid = (rBase + rTip) * 0.52
  const p1 = `${(cx + rBase * Math.cos(a0)).toFixed(2)},${(cy + rBase * Math.sin(a0)).toFixed(2)}`
  const p2 = `${(cx + rMid * Math.cos(aL)).toFixed(2)},${(cy + rMid * Math.sin(aL)).toFixed(2)}`
  const p3 = `${(cx + rTip * Math.cos(a0)).toFixed(2)},${(cy + rTip * Math.sin(a0)).toFixed(2)}`
  const p4 = `${(cx + rMid * Math.cos(aR)).toFixed(2)},${(cy + rMid * Math.sin(aR)).toFixed(2)}`
  return `${p1} ${p2} ${p3} ${p4}`
}

interface RosetteProps {
  cx: number
  cy: number
  r: number
  variant: 'major12' | 'medium8' | 'minor8' | 'mini8'
  ghost?: boolean
  filterId?: string
}

/**
 * Multi-faceted Fassi Zellij ceramic rosette:
 * Bleu de Fès (#133A72), Zellij Teal (#2A7B76), Ochre Gold (#D6941E), Terracotta Crimson (#B83D22).
 */
function ZellijRosette({ cx, cy, r, variant, ghost = false, filterId }: RosetteProps) {
  const palette = {
    navy: '#133A72',
    teal: '#2A7B76',
    ochre: '#D6941E',
    crimson: '#B83D22',
  }

  if (ghost) {
    const pts = variant === 'major12' ? 12 : 8
    const step = 360 / pts
    return (
      <g className="text-[#133A72] dark:text-[#DFA642]" opacity="0.07" fill="none" stroke="currentColor">
        <polygon points={starPoints(cx, cy, pts, r, r * 0.72, 0)} strokeWidth="1.2" />
        <polygon points={starPoints(cx, cy, pts, r * 0.72, r * 0.44, step / 2)} strokeWidth="1" />
        <polygon points={starPoints(cx, cy, pts, r * 0.4, r * 0.24, 0)} strokeWidth="1" />
        <circle cx={cx} cy={cy} r={r * 0.14} strokeWidth="0.9" />
        {Array.from({ length: pts }).map((_, i) => (
          <polygon
            key={i}
            points={kiteFacet(cx, cy, i * step, r * 0.42, r * 0.66, r * 0.94, step * 0.26)}
            strokeWidth="0.85"
          />
        ))}
      </g>
    )
  }

  if (variant === 'major12') {
    const pts = 12
    const step = 360 / pts
    return (
      <g filter={filterId ? `url(#${filterId})` : undefined}>
        <polygon
          points={starPoints(cx, cy, pts, r * 1.07, r * 0.81, 0)}
          className="fill-[#FCFBF8] dark:fill-[#0E1C31]"
        />
        {Array.from({ length: pts }).map((_, i) => {
          const deg = i * step
          const colors = [palette.navy, palette.teal, palette.ochre, palette.crimson]
          return (
            <polygon
              key={`outer-${i}`}
              points={crownFacet(cx, cy, deg, r * 0.68, r * 0.99, step * 0.34)}
              fill={colors[i % 4]}
            />
          )
        })}
        {Array.from({ length: pts }).map((_, i) => {
          const deg = i * step + step / 2
          const colors = [palette.ochre, palette.crimson, palette.navy, palette.teal]
          return (
            <polygon
              key={`mid-${i}`}
              points={kiteFacet(cx, cy, deg, r * 0.41, r * 0.62, r * 0.81, step * 0.29)}
              fill={colors[i % 4]}
            />
          )
        })}
        {Array.from({ length: pts }).map((_, i) => {
          const deg = i * step
          const colors = [palette.crimson, palette.ochre, palette.teal, palette.navy]
          return (
            <polygon
              key={`inner-${i}`}
              points={kiteFacet(cx, cy, deg, r * 0.37, r * 0.51, r * 0.64, step * 0.22)}
              fill={colors[i % 4]}
            />
          )
        })}
        <polygon
          points={starPoints(cx, cy, pts, r * 0.39, r * 0.28, step / 2)}
          className="fill-[#FCFBF8] dark:fill-[#0E1C31]"
        />
        <polygon
          points={starPoints(cx, cy, pts, r * 0.34, r * 0.24, step / 2)}
          fill={palette.teal}
        />
      </g>
    )
  }

  if (variant === 'medium8') {
    const pts = 8
    const step = 45
    return (
      <g filter={filterId ? `url(#${filterId})` : undefined}>
        <polygon
          points={starPoints(cx, cy, pts, r * 1.1, r * 0.82, 0)}
          className="fill-[#FCFBF8] dark:fill-[#0E1C31]"
        />
        {Array.from({ length: pts }).map((_, i) => {
          const deg = i * step
          const colors = [palette.crimson, palette.teal, palette.ochre, palette.navy]
          return (
            <polygon
              key={`m-out-${i}`}
              points={crownFacet(cx, cy, deg, r * 0.55, r * 0.99, step * 0.34)}
              fill={colors[i % 4]}
            />
          )
        })}
        {Array.from({ length: pts }).map((_, i) => {
          const deg = i * step + step / 2
          const colors = [palette.ochre, palette.navy, palette.teal, palette.crimson]
          return (
            <polygon
              key={`m-mid-${i}`}
              points={kiteFacet(cx, cy, deg, r * 0.38, r * 0.59, r * 0.8, step * 0.28)}
              fill={colors[i % 4]}
            />
          )
        })}
        <polygon
          points={starPoints(cx, cy, pts, r * 0.42, r * 0.29, 0)}
          className="fill-[#FCFBF8] dark:fill-[#0E1C31]"
        />
        <polygon
          points={starPoints(cx, cy, pts, r * 0.35, r * 0.24, 0)}
          fill={palette.navy}
        />
        <polygon
          points={starPoints(cx, cy, pts, r * 0.19, r * 0.13, 22.5)}
          fill={palette.ochre}
        />
      </g>
    )
  }

  if (variant === 'minor8') {
    const pts = 8
    return (
      <g filter={filterId ? `url(#${filterId})` : undefined}>
        <polygon
          points={starPoints(cx, cy, pts, r * 1.15, r * 0.84, 0)}
          className="fill-[#FCFBF8] dark:fill-[#0E1C31]"
        />
        <polygon points={starPoints(cx, cy, pts, r, r * 0.72, 0)} fill={palette.navy} />
        <polygon
          points={starPoints(cx, cy, pts, r * 0.74, r * 0.52, 22.5)}
          className="fill-[#FCFBF8] dark:fill-[#0E1C31]"
        />
        <polygon points={starPoints(cx, cy, pts, r * 0.64, r * 0.45, 22.5)} fill={palette.ochre} />
        <polygon points={starPoints(cx, cy, pts, r * 0.32, r * 0.22, 0)} fill={palette.teal} />
      </g>
    )
  }

  return (
    <polygon
      points={starPoints(cx, cy, 8, r, r * 0.7, 0)}
      fill={cx % 3 === 0 ? palette.ochre : cx % 2 === 0 ? palette.teal : palette.crimson}
    />
  )
}

/**
 * Full-bleed architectural Fassi Zellij Hero & Auth background composition.
 */
export function ZelligeHeroArt({
  isRTL = false,
  subtle = false,
}: {
  isRTL?: boolean
  subtle?: boolean
}) {
  const uid = useId().replace(/:/g, '')
  const shadowId = `zellij-tile-shadow-${uid}`

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Subtle carved plaster (gebs) ghost rosettes */}
      <svg
        viewBox="0 0 600 520"
        fill="none"
        className={`absolute top-0 h-full w-[480px] opacity-90 ${
          isRTL ? 'right-0 -scale-x-100' : 'left-0'
        }`}
      >
        <ZellijRosette cx={92} cy={220} r={145} variant="major12" ghost />
        <ZellijRosette cx={36} cy={52} r={54} variant="medium8" ghost />
        <ZellijRosette cx={310} cy={455} r={125} variant="major12" ghost />
        <ZellijRosette cx={430} cy={110} r={62} variant="medium8" ghost />
      </svg>

      {/* Signature Fassi Zellij ceramic rosette cluster */}
      <svg
        viewBox="0 0 720 620"
        fill="none"
        className={`absolute -top-8 h-[114%] w-[520px] sm:w-[620px] lg:w-[740px] ${
          subtle
            ? 'opacity-25 sm:opacity-35 dark:opacity-20'
            : 'opacity-35 sm:opacity-55 lg:opacity-90 dark:opacity-30 dark:lg:opacity-55'
        } ${isRTL ? 'left-0 -scale-x-100' : 'right-0'}`}
      >
        <defs>
          <filter id={shadowId} x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#13294B" floodOpacity="0.14" />
          </filter>
        </defs>

        <ZellijRosette cx={610} cy={88} r={118} variant="major12" ghost />
        <ZellijRosette cx={245} cy={495} r={135} variant="major12" ghost />

        <ZellijRosette cx={315} cy={42} r={108} variant="major12" filterId={shadowId} />
        <ZellijRosette cx={482} cy={56} r={56} variant="medium8" filterId={shadowId} />
        <ZellijRosette cx={560} cy={224} r={116} variant="major12" filterId={shadowId} />
        <ZellijRosette cx={668} cy={386} r={58} variant="medium8" filterId={shadowId} />
        <ZellijRosette cx={645} cy={560} r={104} variant="major12" filterId={shadowId} />

        <ZellijRosette cx={175} cy={62} r={24} variant="minor8" filterId={shadowId} />
        <ZellijRosette cx={412} cy={176} r={26} variant="minor8" filterId={shadowId} />
        <ZellijRosette cx={386} cy={272} r={46} variant="medium8" filterId={shadowId} />
        <ZellijRosette cx={686} cy={262} r={24} variant="minor8" filterId={shadowId} />
        <ZellijRosette cx={522} cy={448} r={48} variant="medium8" filterId={shadowId} />
        <ZellijRosette cx={455} cy={372} r={22} variant="minor8" filterId={shadowId} />

        <ZellijRosette cx={562} cy={72} r={13} variant="mini8" />
        <ZellijRosette cx={312} cy={254} r={12} variant="mini8" />
        <ZellijRosette cx={630} cy={312} r={12} variant="mini8" />
        <ZellijRosette cx={462} cy={456} r={11} variant="mini8" />
      </svg>

      {!subtle && (
        <div
          className={`absolute inset-0 ${
            isRTL
              ? 'bg-gradient-to-l from-[#FCFBF8] via-[#FCFBF8]/85 via-45% to-transparent dark:from-[#0A1526] dark:via-[#0A1526]/88 dark:via-45% dark:to-transparent'
              : 'bg-gradient-to-r from-[#FCFBF8] via-[#FCFBF8]/85 via-45% to-transparent dark:from-[#0A1526] dark:via-[#0A1526]/88 dark:via-45% dark:to-transparent'
          }`}
        />
      )}
    </div>
  )
}

/**
 * Repeating Moroccan Zellij architectural tile frieze (Bandeau Zellij Fassi)
 * for institutional headers, sidebar tops, auth cards, and footer crowns.
 */
export function ZelligeFrieze({
  height = 8,
  className = '',
}: {
  height?: number
  className?: string
}) {
  const uid = useId().replace(/:/g, '')
  const patternId = `zellij-frieze-${uid}`

  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden leading-none shrink-0 ${className}`}
      style={{ height: `${height}px` }}
    >
      <svg className="h-full w-full" preserveAspectRatio="none">
        <defs>
          <pattern id={patternId} width="64" height="16" patternUnits="userSpaceOnUse">
            <rect width="64" height="16" fill="#0B1F3F" />
            <polygon points="8,0 16,8 8,16 0,8" fill="#133A72" />
            <polygon points="8,3 13,8 8,13 3,8" fill="#D6941E" />
            <polygon points="24,0 32,8 24,16 16,8" fill="#2A7B76" />
            <polygon points="24,4 28,8 24,12 20,8" fill="#FCFBF8" opacity="0.9" />
            <polygon points="40,0 48,8 40,16 32,8" fill="#A31F24" />
            <polygon points="40,3 45,8 40,13 35,8" fill="#D6941E" />
            <polygon points="56,0 64,8 56,16 48,8" fill="#2A7B76" />
            <polygon points="56,4 60,8 56,12 52,8" fill="#FCFBF8" opacity="0.9" />
            <line x1="0" y1="8" x2="64" y2="8" stroke="#FCFBF8" strokeOpacity="0.18" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  )
}

/**
 * Crisp 8-pointed Moroccan Khatam star emblem for institutional section markers.
 */
export function KhatamStar({
  className,
  size,
}: {
  className?: string
  size?: number
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      width={size}
      height={size}
      className={className ?? (size ? undefined : 'h-3.5 w-3.5')}
    >
      <polygon points={starPoints(12, 12, 8, 10.5, 7.2, 0)} fill="currentColor" />
      <polygon
        points={starPoints(12, 12, 8, 5.2, 3.6, 22.5)}
        fill="#FCFBF8"
        className="dark:fill-[#0B1526]"
      />
    </svg>
  )
}

/**
 * Subtle embossed corner rosette watermark for editorial sections & dark institutional panels.
 */
export function ZelligeCornerWatermark({
  side = 'end',
  inverted = false,
}: {
  side?: 'start' | 'end'
  inverted?: boolean
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 360"
      fill="none"
      className={`pointer-events-none absolute top-0 h-[340px] w-[340px] select-none ${
        side === 'end' ? 'end-0' : 'start-0'
      } ${
        inverted
          ? 'text-[#E5C178] opacity-[0.075]'
          : 'text-[#133A72] dark:text-[#DFA642] opacity-[0.055]'
      }`}
    >
      <g stroke="currentColor" fill="none">
        <polygon points={starPoints(230, 120, 12, 155, 114, 0)} strokeWidth="1.2" />
        <polygon points={starPoints(230, 120, 12, 114, 72, 15)} strokeWidth="1" />
        <polygon points={starPoints(230, 120, 12, 66, 40, 0)} strokeWidth="1" />
        {Array.from({ length: 12 }).map((_, i) => (
          <polygon
            key={i}
            points={kiteFacet(230, 120, i * 30, 66, 104, 148, 7.5)}
            strokeWidth="0.85"
          />
        ))}
        <polygon points={starPoints(88, 268, 8, 64, 46, 0)} strokeWidth="1" />
        <polygon points={starPoints(88, 268, 8, 42, 28, 22.5)} strokeWidth="0.9" />
      </g>
    </svg>
  )
}
