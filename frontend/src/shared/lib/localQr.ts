import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'

/**
 * Generates an inline SVG data URI for a QR code entirely locally (zero external API calls).
 */
export function generateLocalQrDataUri(value: string, size = 140): string {
  const safeValue = value || ''
  const svgMarkup = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      value: safeValue,
      size,
      level: 'M',
      includeMargin: true,
      bgColor: '#FFFFFF',
      fgColor: '#000000',
    })
  )
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`
}

/**
 * Renders a QR code locally on an offscreen canvas and downloads it as a high-res PNG.
 */
export async function downloadLocalQrPng(value: string, filename: string, size = 600): Promise<void> {
  const svgUri = generateLocalQrDataUri(value, size)
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Impossible de générer l’image QR locale.'))
    image.src = svgUri
  })

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Contexte graphique canvas indisponible.')
  }

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(img, 0, 0, size, size)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png')
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  if (blob) {
    URL.revokeObjectURL(url)
  }
}
