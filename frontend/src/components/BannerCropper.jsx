import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'

const JPEG_QUALITY = 0.86

/**
 * Recortador de banners: muestra la imagen dentro de un marco con la proporción exacta
 * (width × height), permite arrastrarla y hacer zoom, y exporta JPEG del tamaño exacto
 * más una versión liviana a la mitad para celulares. Todo ocurre en el navegador.
 *
 * cropRef.current.exportBlobs() → Promise<{ image: Blob, mobile: Blob } | null>
 */
export default function BannerCropper({ width, height, cropRef, initialUrl }) {
  const frameRef = useRef(null)
  const drag = useRef(null)
  const [img, setImg] = useState(null)
  const [frameW, setFrameW] = useState(800)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 }) // en píxeles del banner final
  const [dragOver, setDragOver] = useState(false)

  // Escala "cover": la imagen siempre llena todo el marco.
  const cover = img ? Math.max(width / img.naturalWidth, height / img.naturalHeight) : 1
  const scale = cover * zoom
  const k = frameW / width // píxeles de pantalla por píxel del banner

  const clamp = (x, y, s = scale) => {
    if (!img) return { x: 0, y: 0 }
    const minX = width - img.naturalWidth * s
    const minY = height - img.naturalHeight * s
    return { x: Math.min(0, Math.max(minX, x)), y: Math.min(0, Math.max(minY, y)) }
  }

  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setFrameW(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const load = (file) => {
    if (!file || !file.type.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const s = Math.max(width / image.naturalWidth, height / image.naturalHeight)
      setImg(image)
      setZoom(1)
      // Centrada al cargar.
      setOffset({ x: (width - image.naturalWidth * s) / 2, y: (height - image.naturalHeight * s) / 2 })
    }
    image.src = url
  }

  const setZoomKeepingCenter = (next) => {
    if (!img) return
    const cx = (width / 2 - offset.x) / scale
    const cy = (height / 2 - offset.y) / scale
    const s = cover * next
    setZoom(next)
    setOffset(clamp(width / 2 - cx * s, height / 2 - cy * s, s))
  }

  // Exportación al tamaño exacto (y a la mitad para celulares).
  useEffect(() => {
    if (!cropRef) return
    cropRef.current = {
      hasImage: Boolean(img),
      exportBlobs: async () => {
        if (!img) return null
        const render = (w, h) =>
          new Promise((resolve) => {
            const canvas = document.createElement('canvas')
            canvas.width = w
            canvas.height = h
            const ctx = canvas.getContext('2d')
            ctx.imageSmoothingQuality = 'high'
            const f = w / width
            ctx.drawImage(img, offset.x * f, offset.y * f, img.naturalWidth * scale * f, img.naturalHeight * scale * f)
            canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
          })
        return { image: await render(width, height), mobile: await render(Math.floor(width / 2), Math.round(height / 2)) }
      },
    }
  })

  const lowResolution = img && (img.naturalWidth < width || img.naturalHeight < height)

  return (
    <div className="cropper">
      <div
        ref={frameRef}
        className={`cropper-frame${img ? ' has-image' : ''}${dragOver ? ' drag-over' : ''}`}
        style={{ aspectRatio: `${width} / ${height}` }}
        onPointerDown={(e) => {
          if (!img) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, start: offset }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const dx = (e.clientX - drag.current.x) / k
          const dy = (e.clientY - drag.current.y) / k
          setOffset(clamp(drag.current.start.x + dx, drag.current.start.y + dy))
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          load(e.dataTransfer.files?.[0])
        }}
      >
        {img ? (
          <img
            src={img.src}
            alt=""
            draggable={false}
            style={{
              left: offset.x * k,
              top: offset.y * k,
              width: img.naturalWidth * scale * k,
              height: img.naturalHeight * scale * k,
            }}
          />
        ) : initialUrl ? (
          <img src={initialUrl} alt="" className="cropper-current" draggable={false} />
        ) : null}

        {!img && (
          <label className="cropper-drop">
            <Icon name="plus" size={28} />
            <strong>{initialUrl ? 'Cambiar imagen' : 'Sube o arrastra la imagen del banner'}</strong>
            <span>
              Se recortará a {width} × {height} px · JPG, PNG o WebP
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => load(e.target.files?.[0])} hidden />
          </label>
        )}
        {img && <span className="cropper-hint">Arrastra la imagen para encuadrarla</span>}
      </div>

      {img && (
        <div className="cropper-tools">
          <Icon name="search" size={16} />
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(e) => setZoomKeepingCenter(Number(e.target.value))}
            aria-label="Zoom"
          />
          <span className="small muted">{Math.round(zoom * 100)}%</span>
          <label className="btn btn-ghost btn-sm">
            Cambiar imagen
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => load(e.target.files?.[0])} hidden />
          </label>
        </div>
      )}
      {lowResolution && (
        <p className="lookup-warn">
          La imagen mide {img.naturalWidth} × {img.naturalHeight} px, menos que el banner ({width} × {height}). Podría verse algo borrosa.
        </p>
      )}
    </div>
  )
}
