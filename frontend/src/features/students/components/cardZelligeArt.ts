/**
 * Fassi Zellige artisan geometry for the official ENCG Fès PVC card (856 × 540 canvas).
 *
 * Crafted specifically for printing on WHITE PVC ("carte blanche"):
 * - Pure #FFFFFF unprinted card body so white PVC shines cleanly with zero cream cast
 * - Crisp ceramic Zellige Fassi frieze (Bleu de Fès, Emerald #2A7B76, Imperial Gold, Fez Ruby)
 * - 16-point Fassi Chamsa rosette watermark + micro-khatam artisan framing around identity & stamp zones
 *
 * IMPORTANT: mirrored 1:1 in
 * backend/app/Http/Controllers/Api/StudentCardController.php::buildZelligeCardSvg()
 * so the DomPDF export matches the Studio preview and Digital Card pixel-for-pixel.
 */

export type CardSide = 'recto' | 'verso'

export interface SvgPrimitive {
  tag: 'rect' | 'polygon' | 'circle' | 'line' | 'polyline'
  attrs: Record<string, string | number>
}

export const ZELLIGE_COLORS = {
  navy: '#0B1F3F',
  ribbon: '#0F3061',
  blue: '#133A72',
  teal: '#2A7B76',
  ruby: '#9E2A2B',
  gold: '#C88A1B',
  goldLight: '#DFA642',
  slateLine: '#CBD5E1',
  white: '#FFFFFF',
} as const

const KHATAM_RATIO = 0.7654 // inner radius ratio of two overlaid squares (authentic 8-point khatam)

const r1 = (v: number) => Math.round(v * 10) / 10

/** 8-point Fassi khatam star (two overlapped squares) as a 16-vertex polygon. */
export function khatamPoints(cx: number, cy: number, radius: number, rotDeg = 0): string {
  const pts: string[] = []
  for (let k = 0; k < 16; k++) {
    const r = k % 2 === 0 ? radius : radius * KHATAM_RATIO
    const a = ((rotDeg + k * 22.5 - 90) * Math.PI) / 180
    pts.push(`${r1(cx + r * Math.cos(a))},${r1(cy + r * Math.sin(a))}`)
  }
  return pts.join(' ')
}

function diamondPoints(cx: number, cy: number, rx: number, ry = rx): string {
  return `${r1(cx)},${r1(cy - ry)} ${r1(cx + rx)},${r1(cy)} ${r1(cx)},${r1(cy + ry)} ${r1(cx - rx)},${r1(cy)}`
}

/**
 * Ceramic Zellige Fassi mosaic frieze:
 * Alternating Bleu de Fès cobalt, Emerald #2A7B76, Gold #DFA642, and Fez Ruby #9E2A2B
 * tessellated with crisp white mortar geometry.
 */
function frieze(topY: number, h: number): SvgPrimitive[] {
  const out: SvgPrimitive[] = [
    { tag: 'rect', attrs: { x: 0, y: topY, width: 856, height: h, fill: ZELLIGE_COLORS.navy } },
  ]
  const tile = h * 2.1
  const cy = topY + h / 2
  const colors = [ZELLIGE_COLORS.goldLight, ZELLIGE_COLORS.teal, ZELLIGE_COLORS.blue, ZELLIGE_COLORS.ruby]
  let i = 0
  for (let x = 0; x < 856 + tile; x += tile) {
    const starColor = colors[i % colors.length]
    const cx = x + tile / 2
    // White tessellation diamond frame between tiles
    out.push({
      tag: 'polygon',
      attrs: {
        points: diamondPoints(x, cy, h * 0.34, h * 0.38),
        fill: ZELLIGE_COLORS.white,
        fillOpacity: 0.92,
      },
    })
    out.push({
      tag: 'polygon',
      attrs: {
        points: diamondPoints(x, cy, h * 0.16, h * 0.18),
        fill: ZELLIGE_COLORS.navy,
      },
    })
    // Authentic 8-point Fassi ceramic star tile
    out.push({
      tag: 'polygon',
      attrs: {
        points: khatamPoints(cx, cy, h * 0.44),
        fill: starColor,
        stroke: ZELLIGE_COLORS.white,
        strokeOpacity: 0.85,
        strokeWidth: 0.7,
      },
    })
    // Crisp white ceramic pearl center
    out.push({
      tag: 'circle',
      attrs: { cx: r1(cx), cy: r1(cy), r: r1(h * 0.11), fill: ZELLIGE_COLORS.white },
    })
    i++
  }
  return out
}

/** Delicate white-PVC security guilloche khatam lattice (clean, airy, zero muddy ink). */
function lattice(xStart: number, xEnd: number, yStart: number, yEnd: number): SvgPrimitive[] {
  const out: SvgPrimitive[] = []
  const tile = 56
  for (let y = yStart; y < yEnd; y += tile) {
    for (let x = xStart; x < xEnd; x += tile) {
      out.push({
        tag: 'polygon',
        attrs: {
          points: khatamPoints(x + tile / 2, y + tile / 2, 16),
          fill: 'none',
          stroke: ZELLIGE_COLORS.blue,
          strokeOpacity: 0.055,
          strokeWidth: 0.85,
        },
      })
      out.push({
        tag: 'polygon',
        attrs: {
          points: diamondPoints(x, y, 4.5),
          fill: 'none',
          stroke: ZELLIGE_COLORS.gold,
          strokeOpacity: 0.11,
          strokeWidth: 0.75,
        },
      })
    }
  }
  return out
}

/** 16-point Fassi Chamsa Rosette watermark (two interlaced khatams + emerald ring + gold core). */
function rosette(cx: number, cy: number, scale: number): SvgPrimitive[] {
  const s = (v: number) => r1(v * scale)
  return [
    { tag: 'circle', attrs: { cx, cy, r: s(128), fill: 'none', stroke: ZELLIGE_COLORS.blue, strokeOpacity: 0.07, strokeWidth: 1.8 } },
    { tag: 'circle', attrs: { cx, cy, r: s(118), fill: 'none', stroke: ZELLIGE_COLORS.gold, strokeOpacity: 0.14, strokeWidth: 1.1 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, s(106), 0), fill: 'none', stroke: ZELLIGE_COLORS.blue, strokeOpacity: 0.085, strokeWidth: 1.3 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, s(106), 22.5), fill: 'none', stroke: ZELLIGE_COLORS.blue, strokeOpacity: 0.085, strokeWidth: 1.3 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, s(62), 11.25), fill: ZELLIGE_COLORS.gold, fillOpacity: 0.045, stroke: ZELLIGE_COLORS.gold, strokeOpacity: 0.17, strokeWidth: 1.0 } },
    { tag: 'circle', attrs: { cx, cy, r: s(27), fill: 'none', stroke: ZELLIGE_COLORS.teal, strokeOpacity: 0.14, strokeWidth: 1.3 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, s(15)), fill: ZELLIGE_COLORS.blue, fillOpacity: 0.075 } },
  ]
}

/** Row of fine engraved gold khatam stars across a royal Bleu de Fès ribbon. */
function ribbonEngraving(cy: number, radius: number, step: number): SvgPrimitive[] {
  const out: SvgPrimitive[] = []
  for (let x = step / 2; x < 856; x += step) {
    out.push({
      tag: 'polygon',
      attrs: {
        points: khatamPoints(x, cy, radius),
        fill: 'none',
        stroke: ZELLIGE_COLORS.goldLight,
        strokeOpacity: 0.16,
        strokeWidth: 0.8,
      },
    })
  }
  return out
}

/** Artisan double-hairline Fassi geometric cadre with 8-point khatam stars at all 4 corners. */
function artisanFrame(x1: number, y1: number, x2: number, y2: number): SvgPrimitive[] {
  const w = x2 - x1
  const h = y2 - y1
  return [
    {
      tag: 'rect',
      attrs: {
        x: x1,
        y: y1,
        width: w,
        height: h,
        rx: 10,
        ry: 10,
        fill: 'none',
        stroke: ZELLIGE_COLORS.blue,
        strokeOpacity: 0.16,
        strokeWidth: 1.1,
      },
    },
    {
      tag: 'rect',
      attrs: {
        x: x1 + 4,
        y: y1 + 4,
        width: w - 8,
        height: h - 8,
        rx: 7,
        ry: 7,
        fill: 'none',
        stroke: ZELLIGE_COLORS.gold,
        strokeOpacity: 0.28,
        strokeWidth: 0.8,
      },
    },
    // Corner Khatam rosettes anchoring the frame
    { tag: 'polygon', attrs: { points: khatamPoints(x1 + 10, y1 + 10, 5.5), fill: ZELLIGE_COLORS.gold, fillOpacity: 0.72 } },
    { tag: 'polygon', attrs: { points: khatamPoints(x2 - 10, y1 + 10, 5.5), fill: ZELLIGE_COLORS.teal, fillOpacity: 0.72 } },
    { tag: 'polygon', attrs: { points: khatamPoints(x1 + 10, y2 - 10, 5.5), fill: ZELLIGE_COLORS.teal, fillOpacity: 0.72 } },
    { tag: 'polygon', attrs: { points: khatamPoints(x2 - 10, y2 - 10, 5.5), fill: ZELLIGE_COLORS.gold, fillOpacity: 0.72 } },
  ]
}

export function buildCardArt(side: CardSide): SvgPrimitive[] {
  const C = ZELLIGE_COLORS
  const p: SvgPrimitive[] = [
    // Pure White PVC card substrate (zero background tint)
    { tag: 'rect', attrs: { x: 0, y: 0, width: 856, height: 540, fill: C.white } },
  ]

  if (side === 'recto') {
    p.push(...lattice(204, 844, 154, 516))
    p.push(...rosette(648, 336, 0.96))

    // Top Ceramic Zellige Frieze + Gold Fillet
    p.push(...frieze(0, 20))
    p.push({ tag: 'rect', attrs: { x: 0, y: 20, width: 856, height: 2.5, fill: C.goldLight } })

    // Subtle geometric arch accent behind the top-right year badge
    p.push({
      tag: 'polygon',
      attrs: { points: '650,22.5 688,102 856,102 856,22.5', fill: C.blue, fillOpacity: 0.035 },
    })

    // Royal Bleu de Fès Title Ribbon with engraved gold khatams
    p.push({ tag: 'rect', attrs: { x: 0, y: 102, width: 856, height: 36, fill: C.ribbon } })
    p.push(...ribbonEngraving(120, 11, 38))
    p.push({ tag: 'rect', attrs: { x: 0, y: 138, width: 856, height: 3, fill: C.goldLight } })

    // Left Bleu de Fès Biometric Column with engraved inner gold zellige tiling
    p.push({ tag: 'rect', attrs: { x: 22, y: 154, width: 170, height: 360, rx: 13, ry: 13, fill: C.navy } })
    for (let y = 176; y <= 490; y += 33) {
      for (let x = 42; x <= 174; x += 33) {
        p.push({
          tag: 'polygon',
          attrs: { points: khatamPoints(x, y, 11), fill: 'none', stroke: C.goldLight, strokeOpacity: 0.16, strokeWidth: 0.8 },
        })
      }
    }
    p.push({ tag: 'rect', attrs: { x: 22, y: 154, width: 170, height: 360, rx: 13, ry: 13, fill: 'none', stroke: C.goldLight, strokeWidth: 2.2 } })
    p.push({ tag: 'line', attrs: { x1: 38, y1: 378, x2: 176, y2: 378, stroke: C.goldLight, strokeOpacity: 0.5, strokeWidth: 1.2 } })

    // Right Identity Artisan Frame on Pure White PVC
    p.push(...artisanFrame(204, 154, 838, 514))

    // Bottom Ceramic Zellige Frieze
    p.push(...frieze(528, 12))
  } else {
    p.push(...lattice(18, 838, 82, 474))
    p.push(...rosette(428, 280, 1.06))

    // Top Ceramic Zellige Frieze + Bleu de Fès Header Bar
    p.push(...frieze(0, 20))
    p.push({ tag: 'rect', attrs: { x: 0, y: 20, width: 856, height: 2.5, fill: C.goldLight } })
    p.push({ tag: 'rect', attrs: { x: 0, y: 22.5, width: 856, height: 48, fill: C.ribbon } })
    p.push(...ribbonEngraving(46.5, 13, 42))
    p.push({ tag: 'rect', attrs: { x: 0, y: 70.5, width: 856, height: 3, fill: C.goldLight } })

    // Crisp Artisan Zellige Cadre enclosing the 7-Cell Stamp Grid
    p.push(...artisanFrame(16, 82, 840, 472))

    // Bottom Royal Bleu de Fès Footer Ribbon + Ceramic Frieze
    p.push({ tag: 'rect', attrs: { x: 0, y: 484, width: 856, height: 3, fill: C.goldLight } })
    p.push({ tag: 'rect', attrs: { x: 0, y: 487, width: 856, height: 41, fill: C.ribbon } })
    p.push(...ribbonEngraving(507.5, 11, 38))
    p.push(...frieze(528, 12))
  }

  return p
}
