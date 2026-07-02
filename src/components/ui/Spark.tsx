import { useEffect, useRef } from 'react'

// Lightweight canvas line chart used for prediction-error / neuromodulator traces.
export function Spark({ data, color, height = 46, fill = false }: { data: number[]; color: string; height?: number; fill?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    const w = cv.clientWidth, h = cv.clientHeight
    cv.width = w * dpr; cv.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    if (data.length < 2) return
    const max = Math.max(...data, 0.001)
    const min = Math.min(...data)
    const span = max - min || 1
    ctx.beginPath()
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * w
      const y = h - ((v - min) / span) * (h - 4) - 2
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    })
    ctx.strokeStyle = color
    ctx.lineWidth = 1.2
    ctx.shadowColor = color
    ctx.shadowBlur = 6
    ctx.stroke()
    if (fill) {
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath()
      ctx.fillStyle = color + '18'; ctx.shadowBlur = 0; ctx.fill()
    }
  }, [data, color, fill])
  return <canvas ref={ref} style={{ width: '100%', height }} />
}
