/**
 * Modern Moroccan State & Fassi Zellige "Carte Professionnelle" SVG Art (856 x 540 canvas).
 *
 * Crafted for white PVC printing:
 * - Pure #FFFFFF substrate
 * - Iconic Moroccan State diagonal Red (#C1272D) & Green (#006233) corner ribbons
 * - Authentic Fassi Zellige ceramic mosaic frieze (Cobalt, Emerald, Gold, Fez Ruby)
 * - Royal Bleu de Fes (#0B1F3F) title ribbon + engraved gold khatams + 16-point Chamsa rosette
 *
 * Mirrored 1:1 in backend/app/Http/Controllers/Api/StaffCardController.php::buildStaffCardSvg()
 */

import { khatamPoints, type SvgPrimitive } from '@features/students/components/cardZelligeArt'

export const STAFF_CARD_COLORS = {
  red: '#C1272D',
  green: '#006233',
  navy: '#0B1F3F',
  ribbon: '#0F3061',
  blue: '#133A72',
  teal: '#2A7B76',
  gold: '#C88A1B',
  goldLight: '#DFA642',
  white: '#FFFFFF',
} as const

function diamondPoints(cx: number, cy: number, rx: number, ry = rx): string {
  return `${Math.round(cx * 10) / 10},${Math.round((cy - ry) * 10) / 10} ${Math.round((cx + rx) * 10) / 10},${Math.round(cy * 10) / 10} ${Math.round(cx * 10) / 10},${Math.round((cy + ry) * 10) / 10} ${Math.round((cx - rx) * 10) / 10},${Math.round(cy * 10) / 10}`
}

/** Ceramic Zellige Fassi mosaic strip (Cobalt, Emerald, Gold, Fez Ruby). */
function zelligeFrieze(topY: number, h: number): SvgPrimitive[] {
  const C = STAFF_CARD_COLORS
  const out: SvgPrimitive[] = [
    { tag: 'rect', attrs: { x: 0, y: topY, width: 856, height: h, fill: C.navy } },
  ]
  const tile = h * 2.1
  const cy = topY + h / 2
  const palette = [C.goldLight, C.teal, C.blue, C.red]
  let i = 0
  for (let x = 0; x < 856 + tile; x += tile) {
    const cx = x + tile / 2
    out.push(
      { tag: 'polygon', attrs: { points: diamondPoints(x, cy, h * 0.32, h * 0.36), fill: C.white, fillOpacity: 0.92 } },
      { tag: 'polygon', attrs: { points: diamondPoints(x, cy, h * 0.14, h * 0.16), fill: C.navy } },
      {
        tag: 'polygon',
        attrs: {
          points: khatamPoints(cx, cy, h * 0.43),
          fill: palette[i % 4],
          stroke: C.white,
          strokeOpacity: 0.85,
          strokeWidth: 0.65,
        },
      },
      { tag: 'circle', attrs: { cx: Math.round(cx * 10) / 10, cy: Math.round(cy * 10) / 10, r: Math.round(h * 0.1 * 10) / 10, fill: C.white } }
    )
    i++
  }
  return out
}

export function buildStaffCardArt(side: 'recto' | 'verso'): SvgPrimitive[] {
  const C = STAFF_CARD_COLORS
  const p: SvgPrimitive[] = [
    { tag: 'rect', attrs: { x: 0, y: 0, width: 856, height: 540, fill: C.white } },
  ]

  // Richer Fassi Zellige guilloche lattice + gold micro-diamonds on white PVC
  const yStart = side === 'recto' ? 142 : 24
  const yEnd = side === 'recto' ? 514 : 472
  const xStart = side === 'recto' ? 204 : 24
  for (let y = yStart; y < yEnd; y += 56) {
    for (let x = xStart; x < 832; x += 56) {
      p.push(
        {
          tag: 'polygon',
          attrs: {
            points: khatamPoints(x + 28, y + 28, 16),
            fill: 'none',
            stroke: C.blue,
            strokeOpacity: 0.055,
            strokeWidth: 0.85,
          },
        },
        {
          tag: 'polygon',
          attrs: {
            points: diamondPoints(x, y, 4.2),
            fill: 'none',
            stroke: C.gold,
            strokeOpacity: 0.11,
            strokeWidth: 0.75,
          },
        }
      )
    }
  }

  // Centered 16-point Fassi Chamsa rosette watermark
  const cx = side === 'recto' ? 600 : 428
  const cy = side === 'recto' ? 328 : 254
  p.push(
    { tag: 'circle', attrs: { cx, cy, r: 124, fill: 'none', stroke: C.teal, strokeOpacity: 0.08, strokeWidth: 1.8 } },
    { tag: 'circle', attrs: { cx, cy, r: 114, fill: 'none', stroke: C.gold, strokeOpacity: 0.14, strokeWidth: 1.1 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, 102, 0), fill: 'none', stroke: C.blue, strokeOpacity: 0.08, strokeWidth: 1.2 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, 102, 22.5), fill: 'none', stroke: C.teal, strokeOpacity: 0.07, strokeWidth: 1.1 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, 48, 11.25), fill: C.gold, fillOpacity: 0.05, stroke: C.gold, strokeOpacity: 0.16, strokeWidth: 1 } }
  )

  if (side === 'recto') {
    // Bottom Ceramic Fassi Zellige Mosaic Frieze
    p.push(...zelligeFrieze(528, 12))
    p.push({ tag: 'rect', attrs: { x: 0, y: 525.5, width: 856, height: 2.5, fill: C.goldLight } })

    // Sleek Moroccan State Diagonal Red & Green Ribbons (Top-Left + Bottom-Right over frieze)
    p.push(
      { tag: 'polygon', attrs: { points: '0,0 92,0 0,92', fill: C.red } },
      { tag: 'polygon', attrs: { points: '92,0 99,0 0,99 0,92', fill: C.white } },
      { tag: 'polygon', attrs: { points: '99,0 134,0 0,134 0,99', fill: C.green } },
      { tag: 'polygon', attrs: { points: '856,482 856,510 826,540 798,540', fill: C.green } },
      { tag: 'polygon', attrs: { points: '856,510 856,540 826,540', fill: C.red } },
      // Royal Bleu de Fes Title Ribbon (y=100..136) with engraved gold khatams
      { tag: 'rect', attrs: { x: 0, y: 100, width: 856, height: 36, fill: C.ribbon } },
      { tag: 'rect', attrs: { x: 0, y: 136, width: 856, height: 3, fill: C.goldLight } }
    )
    for (let x = 22; x < 856; x += 40) {
      p.push({
        tag: 'polygon',
        attrs: { points: khatamPoints(x, 118, 10.5), fill: 'none', stroke: C.goldLight, strokeOpacity: 0.16, strokeWidth: 0.8 },
      })
    }

    // Left Navy Biometric Pillar with engraved gold tiling
    p.push({ tag: 'rect', attrs: { x: 24, y: 152, width: 168, height: 362, rx: 12, ry: 12, fill: C.navy } })
    for (let y = 174; y <= 494; y += 34) {
      for (let x = 44; x <= 174; x += 34) {
        p.push({
          tag: 'polygon',
          attrs: { points: khatamPoints(x, y, 10.5), fill: 'none', stroke: C.goldLight, strokeOpacity: 0.14, strokeWidth: 0.8 },
        })
      }
    }
    p.push(
      { tag: 'rect', attrs: { x: 24, y: 152, width: 168, height: 362, rx: 12, ry: 12, fill: 'none', stroke: C.goldLight, strokeWidth: 2 } },
      // Double-hairline Fassi artisan frame around identity panel + 4 corner khatams
      { tag: 'rect', attrs: { x: 204, y: 152, width: 634, height: 362, rx: 10, ry: 10, fill: 'none', stroke: C.blue, strokeOpacity: 0.15, strokeWidth: 1.1 } },
      { tag: 'rect', attrs: { x: 208, y: 156, width: 626, height: 354, rx: 7, ry: 7, fill: 'none', stroke: C.gold, strokeOpacity: 0.28, strokeWidth: 0.8 } },
      { tag: 'polygon', attrs: { points: khatamPoints(214, 162, 5.2), fill: C.gold, fillOpacity: 0.72 } },
      { tag: 'polygon', attrs: { points: khatamPoints(828, 162, 5.2), fill: C.teal, fillOpacity: 0.72 } },
      { tag: 'polygon', attrs: { points: khatamPoints(214, 504, 5.2), fill: C.teal, fillOpacity: 0.72 } },
      { tag: 'polygon', attrs: { points: khatamPoints(828, 504, 5.2), fill: C.gold, fillOpacity: 0.72 } }
    )
  } else {
    // Verso Top Ceramic Fassi Zellige Mosaic Frieze + Gold Fillet
    p.push(...zelligeFrieze(0, 12))
    p.push({ tag: 'rect', attrs: { x: 0, y: 12, width: 856, height: 2.5, fill: C.goldLight } })

    // Sleek Moroccan State Diagonal Red & Green ribbons (Top-Right over frieze & Bottom-Left)
    p.push(
      { tag: 'polygon', attrs: { points: '718,0 752,0 856,104 856,138', fill: C.green } },
      { tag: 'polygon', attrs: { points: '752,0 759,0 856,97 856,104', fill: C.white } },
      { tag: 'polygon', attrs: { points: '759,0 856,0 856,97', fill: C.red } },
      { tag: 'polygon', attrs: { points: '0,382 0,416 124,540 158,540', fill: C.green } },
      { tag: 'polygon', attrs: { points: '0,416 0,423 117,540 124,540', fill: C.white } },
      { tag: 'polygon', attrs: { points: '0,423 0,540 117,540', fill: C.red } },
      // Double-hairline Fassi frame + 4 corner khatams
      { tag: 'rect', attrs: { x: 18, y: 24, width: 820, height: 446, rx: 10, ry: 10, fill: 'none', stroke: C.blue, strokeOpacity: 0.15, strokeWidth: 1.1 } },
      { tag: 'rect', attrs: { x: 23, y: 29, width: 810, height: 436, rx: 7, ry: 7, fill: 'none', stroke: C.gold, strokeOpacity: 0.28, strokeWidth: 0.85 } },
      { tag: 'polygon', attrs: { points: khatamPoints(29, 35, 5.2), fill: C.gold, fillOpacity: 0.72 } },
      { tag: 'polygon', attrs: { points: khatamPoints(827, 35, 5.2), fill: C.teal, fillOpacity: 0.72 } },
      { tag: 'polygon', attrs: { points: khatamPoints(29, 459, 5.2), fill: C.teal, fillOpacity: 0.72 } },
      { tag: 'polygon', attrs: { points: khatamPoints(827, 459, 5.2), fill: C.gold, fillOpacity: 0.72 } },
      // Bottom Navy Institutional Ribbon
      { tag: 'rect', attrs: { x: 0, y: 484, width: 856, height: 3, fill: C.goldLight } },
      { tag: 'rect', attrs: { x: 0, y: 487, width: 856, height: 53, fill: C.navy } }
    )
  }

  return p
}
