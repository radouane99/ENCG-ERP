import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Crop, RotateCcw, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react'

interface PhotoCropperModalProps {
  file: File
  onCancel: () => void
  onApply: (croppedFile: File) => void
}

const FRAME_W = 224 // 7 * 32
const FRAME_H = 288 // 9 * 32 (exact 35 x 45 mm ratio)
const MIN_ZOOM = 1 // Always fill 100% of the 35x45mm frame (no empty borders)
const MAX_ZOOM = 2.6

function clampOffset(x: number, y: number, baseW: number, baseH: number, zoom: number) {
  const maxX = Math.max(0, (baseW * zoom - FRAME_W) / 2)
  const maxY = Math.max(0, (baseH * zoom - FRAME_H) / 2)
  return {
    x: Math.round(Math.min(maxX, Math.max(-maxX, x))),
    y: Math.round(Math.min(maxY, Math.max(-maxY, y))),
  }
}

/**
 * Interactive 35 x 45 mm (ratio 7:9) Moroccan official ID photo cropper.
 * Automatically detects head/face position to center the portrait inside the
 * biometric oval without ever leaving empty margins.
 */
export default function PhotoCropperModal({ file, onCancel, onApply }: PhotoCropperModalProps) {
  const [imageUrl, setImageUrl] = useState<string>('')
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setImageUrl(url)
    setNaturalSize(null)
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    return () => URL.revokeObjectURL(url)
  }, [file])

  const baseScale = naturalSize ? Math.max(FRAME_W / naturalSize.w, FRAME_H / naturalSize.h) : 1
  const baseW = naturalSize ? naturalSize.w * baseScale : FRAME_W
  const baseH = naturalSize ? naturalSize.h * baseScale : FRAME_H

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clampedZ = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoom.toFixed(2))))
      setZoom(clampedZ)
      setOffset((prev) => clampOffset(prev.x, prev.y, baseW, baseH, clampedZ))
    },
    [baseW, baseH]
  )

  /**
   * Smart biometric auto-framing:
   * 1. Detects skin/face region + top-of-head vs upper-corner studio background
   * 2. Centers face horizontally and aligns head + chin to the 35x45 biometric oval
   * 3. Guarantees zoom >= 1.0 and clamped offsets (zero empty margins)
   */
  const computeAutoFit = useCallback((img: HTMLImageElement) => {
    const nw = img.naturalWidth
    const nh = img.naturalHeight
    if (!nw || !nh) return

    const bScale = Math.max(FRAME_W / nw, FRAME_H / nh)
    const bW = nw * bScale
    const bH = nh * bScale

    const scanW = Math.min(200, nw)
    const scanH = Math.max(1, Math.round((nh / nw) * scanW))
    const probe = document.createElement('canvas')
    probe.width = scanW
    probe.height = scanH
    const pctx = probe.getContext('2d')
    if (!pctx) return

    pctx.drawImage(img, 0, 0, scanW, scanH)
    const { data } = pctx.getImageData(0, 0, scanW, scanH)
    const px = (x: number, y: number) => {
      const i = (y * scanW + x) * 4
      return [data[i], data[i + 1], data[i + 2]]
    }

    // Sample upper studio background (top-left & top-right corners)
    const topL = px(2, 2)
    const topR = px(Math.max(0, scanW - 3), 2)
    const bg = [0, 1, 2].map((c) => Math.round((topL[c] + topR[c]) / 2))

    // Detect skin-tone pixels in upper 75% of photo to locate the face
    let sumX = 0
    let sumY = 0
    let skinCount = 0
    let skinMinY = scanH
    let skinMaxY = 0
    let skinMinX = scanW
    let skinMaxX = 0

    const maxScanY = Math.floor(scanH * 0.78)
    for (let y = 2; y < maxScanY; y += 2) {
      for (let x = 2; x < scanW - 2; x += 2) {
        const [r, g, b] = px(x, y)
        const bgDiff = Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2])
        const maxC = Math.max(r, g, b)
        const minC = Math.min(r, g, b)
        const isSkin =
          bgDiff > 24 &&
          r > 85 &&
          g > 40 &&
          b > 20 &&
          r > g &&
          r > b &&
          maxC - minC > 15 &&
          Math.abs(r - g) > 10
        if (isSkin) {
          sumX += x
          sumY += y
          skinCount++
          if (y < skinMinY) skinMinY = y
          if (y > skinMaxY) skinMaxY = y
          if (x < skinMinX) skinMinX = x
          if (x > skinMaxX) skinMaxX = x
        }
      }
    }

    if (skinCount < 25) {
      setZoom(1)
      setOffset(clampOffset(0, Math.round(bH * 0.08), bW, bH, 1))
      return
    }

    const faceCxNorm = sumX / skinCount / scanW // 0..1
    const faceCyNorm = sumY / skinCount / scanH // 0..1
    const faceHNorm = Math.max(0.18, (skinMaxY - skinMinY) / scanH)

    // Estimate top of hair above forehead by scanning upward at faceCx
    const cxPx = Math.min(scanW - 1, Math.max(0, Math.round(faceCxNorm * scanW)))
    let headTopY = Math.max(0, skinMinY - Math.round(faceHNorm * scanH * 0.38))
    for (let y = Math.max(0, skinMinY); y >= 0; y--) {
      const [r, g, b] = px(cxPx, y)
      const bgDiff = Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2])
      if (bgDiff > 32) {
        headTopY = y
      }
    }
    const headTopNorm = headTopY / scanH
    const headSpanNorm = Math.max(0.28, skinMaxY / scanH - headTopNorm)

    // Desired biometric head span inside 288px frame: ~152px (~53%) so hair + shoulders both show clearly
    const desiredHeadPx = 152
    const currentHeadPx = headSpanNorm * bH
    const rawZoom = desiredHeadPx / Math.max(40, currentHeadPx)
    const targetZoom = Math.min(1.5, Math.max(MIN_ZOOM, Number(rawZoom.toFixed(2))))

    // Align top of head/hair to ~10% from top (y=28 of 288) so face is centered & shoulders fill bottom ~28%
    const desiredOffsetX = (0.5 - faceCxNorm) * bW * targetZoom
    const desiredOffsetY = (0.10 - headTopNorm) * bH * targetZoom + (bH * targetZoom - FRAME_H) / 2
    const clamped = clampOffset(desiredOffsetX, desiredOffsetY, bW, bH, targetZoom)

    // Fallback check: keep face center inside oval if image is taller/cropped
    if (Number.isNaN(clamped.x) || Number.isNaN(clamped.y) || faceCyNorm <= 0) {
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      return
    }

    setZoom(targetZoom)
    setOffset(clamped)
  }, [])

  const handleConfirm = () => {
    const img = imgRef.current
    if (!img || !img.naturalWidth || !img.naturalHeight) return

    const outW = 420
    const outH = 540
    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, outW, outH)

    // Exact WYSIWYG mapping from FRAME_W x FRAME_H preview to 420 x 540 (7:9) output
    const previewRatio = outW / FRAME_W
    const drawW = baseW * zoom * previewRatio
    const drawH = baseH * zoom * previewRatio
    const dx = (outW - drawW) / 2 + offset.x * previewRatio
    const dy = (outH - drawH) / 2 + offset.y * previewRatio

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, dx, dy, drawW, drawH)

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const baseName = file.name.replace(/\.[^.]+$/, '')
        const cropped = new File([blob], `${baseName}_35x45.jpg`, { type: 'image/jpeg' })
        onApply(cropped)
      },
      'image/jpeg',
      0.94
    )
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#0B1F3F] text-[#DFA642] flex items-center justify-center shrink-0">
              <Crop className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Ajuster la photo — Format 35 × 45 mm</h3>
              <p className="text-[11px] text-muted-foreground">
                Cadrage biométrique automatique 7:9 · Glissez ou zoomez pour ajuster si besoin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-muted cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 7:9 Biometric Crop Frame (224px x 288px) */}
        <div className="flex justify-center">
          <div
            className="relative w-56 h-72 overflow-hidden rounded-xl border-2 border-[#133A72] bg-white select-none cursor-grab active:cursor-grabbing shadow-inner"
            onWheel={(e) => {
              e.preventDefault()
              const delta = e.deltaY < 0 ? 0.06 : -0.06
              applyZoom(zoom + delta)
            }}
            onPointerDown={(e) => {
              setDragging(true)
              dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
              ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!dragging || !dragStart.current) return
              const next = clampOffset(
                dragStart.current.ox + (e.clientX - dragStart.current.x),
                dragStart.current.oy + (e.clientY - dragStart.current.y),
                baseW,
                baseH,
                zoom
              )
              setOffset(next)
            }}
            onPointerUp={() => {
              setDragging(false)
              dragStart.current = null
            }}
          >
            {imageUrl && (
              <img
                ref={imgRef}
                src={imageUrl}
                alt="Aperçu photo 35x45"
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget
                  if (el.naturalWidth && el.naturalHeight) {
                    setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight })
                    computeAutoFit(el)
                  }
                }}
                className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
                style={{
                  width: `${baseW}px`,
                  height: `${baseH}px`,
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
              />
            )}

            {/* Clean 35x45mm head & shoulders guide (no dark mask hiding hair or shoulders) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 224 288"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {/* Subtle corner framing brackets */}
              <path d="M 14 34 L 14 14 L 34 14" fill="none" stroke="#DFA642" strokeWidth="1.6" strokeOpacity="0.9" />
              <path d="M 190 14 L 210 14 L 210 34" fill="none" stroke="#DFA642" strokeWidth="1.6" strokeOpacity="0.9" />
              <path d="M 14 254 L 14 274 L 34 274" fill="none" stroke="#DFA642" strokeWidth="1.6" strokeOpacity="0.9" />
              <path d="M 190 274 L 210 274 L 210 254" fill="none" stroke="#DFA642" strokeWidth="1.6" strokeOpacity="0.9" />
              {/* Head + shoulders silhouette guide */}
              <ellipse
                cx="112"
                cy="112"
                rx="60"
                ry="78"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.85"
                strokeWidth="1.15"
                strokeDasharray="4 3"
              />
              <line x1="40" y1="104" x2="54" y2="104" stroke="#DFA642" strokeOpacity="0.85" strokeWidth="1.2" />
              <line x1="170" y1="104" x2="184" y2="104" stroke="#DFA642" strokeOpacity="0.85" strokeWidth="1.2" />
              <path
                d="M 18 286 C 28 228, 66 212, 112 212 C 158 212, 196 228, 206 286"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.8"
                strokeWidth="1.15"
                strokeDasharray="4 3"
              />
            </svg>

            <span className="pointer-events-none absolute top-2 left-2 rounded bg-[#0B1F3F]/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
              {Math.round(zoom * 100)}%
            </span>
            <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-[#0B1F3F]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-[#DFA642] border border-[#DFA642]/30">
              35 × 45 mm
            </span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-2.5 px-2">
          <button
            type="button"
            onClick={() => applyZoom(zoom - 0.1)}
            className="p-1 rounded hover:bg-muted cursor-pointer"
            title="Dézoomer"
          >
            <ZoomOut className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.02}
            value={zoom}
            onChange={(e) => applyZoom(Number(e.target.value))}
            className="flex-1 accent-[#133A72]"
          />
          <button
            type="button"
            onClick={() => applyZoom(zoom + 0.1)}
            className="p-1 rounded hover:bg-muted cursor-pointer"
            title="Zoomer"
          >
            <ZoomIn className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (imgRef.current) computeAutoFit(imgRef.current)
            }}
            title="Cadrage automatique 35×45"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#133A72]/30 bg-[#133A72]/5 text-[11px] font-bold text-[#133A72] hover:bg-[#133A72]/10 cursor-pointer"
          >
            <Sparkles className="h-3 w-3 text-[#C88A1B]" /> Auto
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1)
              setOffset({ x: 0, y: 0 })
            }}
            title="Réinitialiser"
            className="p-1.5 rounded-lg border border-border hover:bg-muted cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-border px-4 py-2 text-xs font-semibold hover:bg-muted cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Check className="h-3.5 w-3.5 text-[#DFA642]" />
            <span>Appliquer le format 35 × 45 mm</span>
          </button>
        </div>
      </div>
    </div>
  )
}
