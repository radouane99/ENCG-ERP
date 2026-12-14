/**
 * Moroccan State Official "Carte Professionnelle" SVG Art (856 x 540 canvas).
 *
 * Crafted for white PVC printing:
 * - Pure #FFFFFF substrate
 * - Iconic Moroccan State diagonal Red (#C1272D) & Green (#006233) ribbons
 * - Subtle Fassi Zellige guilloche lattice + 16-point rosette security watermark
 *
 * Mirrored 1:1 in backend/app/Http/Controllers/Api/StaffCardController.php::buildStaffCardSvg()
 */

import { khatamPoints, type SvgPrimitive } from '@features/students/components/cardZelligeArt'

export const STAFF_CARD_COLORS = {
  red: '#C1272D',
  green: '#006233',
  navy: '#0B1F3F',
  blue: '#133A72',
  gold: '#C88A1B',
  goldLight: '#DFA642',
  white: '#FFFFFF',
} as const

export function buildStaffCardArt(side: 'recto' | 'verso'): SvgPrimitive[] {
  const C = STAFF_CARD_COLORS
  const p: SvgPrimitive[] = [
    { tag: 'rect', attrs: { x: 0, y: 0, width: 856, height: 540, fill: C.white } },
  ]

  // Subtle Fassi guilloche lattice over white PVC
  for (let y = 36; y < 510; y += 64) {
    for (let x = 36; x < 828; x += 64) {
      p.push({
        tag: 'polygon',
        attrs: {
          points: khatamPoints(x + 32, y + 32, 16),
          fill: 'none',
          stroke: C.green,
          strokeOpacity: 0.045,
          strokeWidth: 0.85,
        },
      })
    }
  }

  // Centered 16-point Moroccan security rosette watermark
  const cx = side === 'recto' ? 540 : 428
  const cy = side === 'recto' ? 305 : 270
  p.push(
    { tag: 'circle', attrs: { cx, cy, r: 122, fill: 'none', stroke: C.green, strokeOpacity: 0.075, strokeWidth: 1.8 } },
    { tag: 'circle', attrs: { cx, cy, r: 112, fill: 'none', stroke: C.gold, strokeOpacity: 0.12, strokeWidth: 1.1 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, 102, 0), fill: 'none', stroke: C.green, strokeOpacity: 0.075, strokeWidth: 1.2 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, 102, 22.5), fill: 'none', stroke: C.red, strokeOpacity: 0.06, strokeWidth: 1.1 } },
    { tag: 'polygon', attrs: { points: khatamPoints(cx, cy, 48, 11.25), fill: C.gold, fillOpacity: 0.045, stroke: C.gold, strokeOpacity: 0.14, strokeWidth: 1 } }
  )

  if (side === 'recto') {
    // Iconic Moroccan State Diagonal Red & Green Ribbons (Top-Left)
    p.push(
      { tag: 'polygon', attrs: { points: '0,0 132,0 0,132', fill: C.red } },
      { tag: 'polygon', attrs: { points: '132,0 140,0 0,140 0,132', fill: C.white } },
      { tag: 'polygon', attrs: { points: '140,0 184,0 0,184 0,140', fill: C.green } },
      // Subtle matching bottom-right corner ribbon accent
      { tag: 'polygon', attrs: { points: '856,472 856,506 822,540 788,540', fill: C.green, fillOpacity: 0.85 } },
      { tag: 'polygon', attrs: { points: '856,506 856,540 822,540', fill: C.red } },
      // Crisp institutional framing border
      { tag: 'rect', attrs: { x: 14, y: 14, width: 828, height: 512, rx: 10, ry: 10, fill: 'none', stroke: C.navy, strokeOpacity: 0.15, strokeWidth: 1.1 } },
      { tag: 'rect', attrs: { x: 0, y: 106, width: 856, height: 3, fill: C.goldLight } },
      // Left dark navy biometric pillar
      { tag: 'rect', attrs: { x: 24, y: 124, width: 168, height: 386, rx: 12, ry: 12, fill: C.navy } },
      { tag: 'rect', attrs: { x: 24, y: 124, width: 168, height: 386, rx: 12, ry: 12, fill: 'none', stroke: C.goldLight, strokeWidth: 2 } }
    )
  } else {
    // Verso: Diagonal Red & Green ribbons (Top-Right & Bottom-Left — State Coat style)
    p.push(
      { tag: 'polygon', attrs: { points: '672,0 716,0 856,140 856,184', fill: C.green } },
      { tag: 'polygon', attrs: { points: '716,0 724,0 856,132 856,140', fill: C.white } },
      { tag: 'polygon', attrs: { points: '724,0 856,0 856,132', fill: C.red } },
      { tag: 'polygon', attrs: { points: '0,356 0,400 140,540 184,540', fill: C.green } },
      { tag: 'polygon', attrs: { points: '0,400 0,408 132,540 140,540', fill: C.white } },
      { tag: 'polygon', attrs: { points: '0,408 0,540 132,540', fill: C.red } },
      // Double-hairline frame
      { tag: 'rect', attrs: { x: 16, y: 16, width: 824, height: 508, rx: 10, ry: 10, fill: 'none', stroke: C.navy, strokeOpacity: 0.18, strokeWidth: 1.2 } },
      { tag: 'rect', attrs: { x: 21, y: 21, width: 814, height: 498, rx: 7, ry: 7, fill: 'none', stroke: C.gold, strokeOpacity: 0.35, strokeWidth: 0.85 } },
      { tag: 'rect', attrs: { x: 0, y: 474, width: 856, height: 3, fill: C.goldLight } },
      { tag: 'rect', attrs: { x: 0, y: 477, width: 856, height: 63, fill: C.navy } }
    )
  }

  return p
}
