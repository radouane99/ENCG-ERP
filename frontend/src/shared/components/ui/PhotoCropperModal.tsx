import { useEffect, useRef, useState } from 'react'
import { Check, Crop, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react'

interface PhotoCropperModalProps {
  file: File
  onCancel: () => void
  onApply: (croppedFile: File) => void
}

/**
 * Interactive 35 x 45 mm (ratio 7:9) Moroccan official ID photo cropper.
 * Outputs a crisp 350 x 450 px JPEG ready for ENCG PVC student cards.
 */
export default function PhotoCropperModal({ file, onCancel, onApply }: PhotoCropperModalProps) {
  const [imageUrl, setImageUrl] = useState<string>('')
  const [zoom, setZoom] = useState(1.1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setImageUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const handleConfirm = () => {
    const img = imgRef.current
    if (!img || !img.naturalWidth || !img.naturalHeight) return

    const outW = 350
    const outH = 450
    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, outW, outH)

    // Cover scaling into 350x450 frame (ratio 7:9)
    const baseScale = Math.max(outW / img.naturalWidth, outH / img.naturalHeight)
    const finalScale = baseScale * zoom
    const drawW = img.naturalWidth * finalScale
    const drawH = img.naturalHeight * finalScale
    const previewRatio = outW / 224 // preview frame width is 224px (w-56)
    const dx = (outW - drawW) / 2 + offset.x * previewRatio
    const dy = (outH - drawH) / 2 + offset.y * previewRatio

    ctx.drawImage(img, dx, dy, drawW, drawH)

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const baseName = file.name.replace(/\.[^.]+$/, '')
        const cropped = new File([blob], `${baseName}_35x45.jpg`, { type: 'image/jpeg' })
        onApply(cropped)
      },
      'image/jpeg',
      0.92
    )
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-primary" />
            <div>
              <h3 className="text-sm font-bold text-foreground">Ajuster la photo — Format 35 × 45 mm</h3>
              <p className="text-[11px] text-muted-foreground">
                Ratio officiel 7:9 · Glissez la photo pour centrer le visage avant validation.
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

        {/* 7:9 Crop Frame (224px x 288px) */}
        <div className="flex justify-center">
          <div
            className="relative w-56 h-72 overflow-hidden rounded-xl border-2 border-[#133A72] bg-slate-100 select-none cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              setDragging(true)
              dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
              ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (!dragging || !dragStart.current) return
              setOffset({
                x: dragStart.current.ox + (e.clientX - dragStart.current.x),
                y: dragStart.current.oy + (e.clientY - dragStart.current.y),
              })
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
                className="pointer-events-none absolute left-1/2 top-1/2 max-w-none min-h-full min-w-full object-cover"
                style={{
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                }}
              />
            )}
            {/* Subtle oval face alignment guide */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-44 w-32 rounded-full border border-dashed border-white/80 shadow-[0_0_0_9999px_rgba(11,31,63,0.18)]" />
            </div>
            <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-[#0B1F3F]/80 px-2 py-0.5 font-mono text-[10px] font-bold text-[#DFA642]">
              35 × 45 mm
            </span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-3 px-2">
          <ZoomOut className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            type="range"
            min={1}
            max={2.6}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-[#133A72]"
          />
          <ZoomIn className="h-4 w-4 text-muted-foreground shrink-0" />
          <button
            type="button"
            onClick={() => {
              setZoom(1.1)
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
