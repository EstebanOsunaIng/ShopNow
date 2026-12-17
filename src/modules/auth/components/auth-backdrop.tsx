"use client"

import { useEffect, useRef, useState } from "react"

export type BackdropVariant = "ola" | "baldosas" | "puntos" | "linterna"

type Pointer = { x: number; y: number; active: boolean }

/** Reads a CSS color variable and returns it as "r, g, b". */
function readRgb(el: Element, name: string, fallback: string) {
  const probe = document.createElement("span")
  probe.style.color = `var(${name}, ${fallback})`
  el.appendChild(probe)
  const rgb = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g)?.slice(0, 3).join(", ")
  probe.remove()
  return rgb ?? "0, 0, 0"
}

/**
 * Interactive background for the auth screens, drawn on a canvas behind the
 * glass card. Reacts to the pointer (mouse or touch drag); without a pointer
 * it keeps a slow ambient motion, and it stays still with reduced motion.
 */
export function AuthBackdrop({ variant }: { variant: BackdropVariant }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const pointer: Pointer = { x: -9999, y: -9999, active: false }
    const smooth = { x: -9999, y: -9999 }
    const tiles = new Map<string, number>()
    let ink = "40, 40, 40"
    let accent = "80, 110, 90"
    let w = 0
    let h = 0
    let raf = 0
    let t = 0

    const readColors = () => {
      ink = readRgb(canvas, "--foreground", "#222")
      accent = readRgb(canvas, "--highlight", "#4f6b57")
    }
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      if (!pointer.active) {
        smooth.x = pointer.x
        smooth.y = pointer.y
      }
      pointer.active = true
    }
    const onLeave = () => {
      pointer.active = false
    }

    // Where the effect is centred: the pointer, or a slow wandering point.
    const focus = () => {
      if (pointer.active) {
        smooth.x += (pointer.x - smooth.x) * 0.12
        smooth.y += (pointer.y - smooth.y) * 0.12
      } else {
        const tx = w * (0.5 + 0.32 * Math.sin(t * 0.00023))
        const ty = h * (0.5 + 0.28 * Math.sin(t * 0.00031 + 1))
        if (smooth.x < -1000) {
          smooth.x = tx
          smooth.y = ty
        }
        smooth.x += (tx - smooth.x) * 0.02
        smooth.y += (ty - smooth.y) * 0.02
      }
      return smooth
    }

    const drawPuntos = () => {
      const f = focus()
      const gap = 24
      const radius = 170
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          const dx = x - f.x
          const dy = y - f.y
          const d = Math.hypot(dx, dy)
          const k = Math.max(0, 1 - d / radius) ** 2
          const push = k * 10
          const px = x + (d ? (dx / d) * push : 0)
          const py = y + (d ? (dy / d) * push : 0)
          ctx.fillStyle = k > 0.02 ? `rgba(${accent}, ${0.25 + k * 0.6})` : `rgba(${ink}, 0.13)`
          ctx.beginPath()
          ctx.arc(px, py, 1 + k * 2.6, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const drawBaldosas = () => {
      const f = focus()
      const size = 56
      const cols = Math.ceil(w / size)
      const rows = Math.ceil(h / size)
      const ox = (w - cols * size) / 2
      const oy = (h - rows * size) / 2
      const cx = Math.floor((f.x - ox) / size)
      const cy = Math.floor((f.y - oy) / size)
      if (cx >= 0 && cy >= 0 && cx < cols && cy < rows) tiles.set(`${cx}:${cy}`, 1)
      ctx.strokeStyle = `rgba(${ink}, 0.07)`
      ctx.lineWidth = 1
      for (let i = 0; i <= cols; i++) {
        ctx.beginPath()
        ctx.moveTo(ox + i * size + 0.5, 0)
        ctx.lineTo(ox + i * size + 0.5, h)
        ctx.stroke()
      }
      for (let j = 0; j <= rows; j++) {
        ctx.beginPath()
        ctx.moveTo(0, oy + j * size + 0.5)
        ctx.lineTo(w, oy + j * size + 0.5)
        ctx.stroke()
      }
      for (const [key, life] of tiles) {
        const [i, j] = key.split(":").map(Number)
        ctx.fillStyle = `rgba(${accent}, ${life * 0.32})`
        ctx.fillRect(ox + i * size + 1, oy + j * size + 1, size - 1, size - 1)
        const next = life - 0.012
        if (next <= 0) tiles.delete(key)
        else tiles.set(key, next)
      }
    }

    const drawOla = () => {
      const f = focus()
      const horizon = h * 0.38
      const rows = 34
      const cols = 70
      for (let j = 0; j < rows; j++) {
        const depth = j / (rows - 1) // 0 = far, 1 = near
        const z = 0.08 + depth ** 1.8
        const baseY = horizon + (h - horizon + 40) * depth ** 1.6
        for (let i = 0; i < cols; i++) {
          const u = i / (cols - 1) - 0.5
          const x = w / 2 + u * w * (0.5 + z * 1.6)
          const wave = Math.sin(i * 0.35 + t * 0.0012) * Math.cos(j * 0.4 + t * 0.0009) * 9 * z
          const d = Math.hypot(x - f.x, baseY - f.y)
          const hill = Math.max(0, 1 - d / 220) ** 2 * 34 * (0.4 + z)
          const y = baseY + wave - hill
          const k = hill / 40
          ctx.fillStyle = k > 0.05 ? `rgba(${accent}, ${0.3 + k * 0.6})` : `rgba(${ink}, ${0.08 + depth * 0.22})`
          ctx.beginPath()
          ctx.arc(x, y, 0.5 + z * 1.4 + k, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const drawLinterna = () => {
      const f = focus()
      const gap = 34
      // Fine grid that only shows inside the light.
      ctx.save()
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 300)
      g.addColorStop(0, `rgba(${accent}, 0.22)`)
      g.addColorStop(0.5, `rgba(${accent}, 0.08)`)
      g.addColorStop(1, `rgba(${accent}, 0)`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      ctx.lineWidth = 1
      for (let x = (w / 2) % gap; x < w; x += gap) {
        for (let y = (h / 2) % gap; y < h; y += gap) {
          const d = Math.hypot(x - f.x, y - f.y)
          const k = Math.max(0, 1 - d / 280)
          if (k <= 0) continue
          ctx.strokeStyle = `rgba(${ink}, ${k * 0.22})`
          ctx.beginPath()
          ctx.moveTo(x - 4, y)
          ctx.lineTo(x + 4, y)
          ctx.moveTo(x, y - 4)
          ctx.lineTo(x, y + 4)
          ctx.stroke()
        }
      }
      ctx.restore()
    }

    const draw = { puntos: drawPuntos, baldosas: drawBaldosas, ola: drawOla, linterna: drawLinterna }[variant]
    const frame = (now: number) => {
      t = now
      ctx.clearRect(0, 0, w, h)
      draw()
      if (!reduced) raf = requestAnimationFrame(frame)
    }

    readColors()
    resize()
    const themeObserver = new MutationObserver(readColors)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    window.addEventListener("resize", resize)
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onMove, { passive: true })
    document.addEventListener("pointerleave", onLeave)
    window.addEventListener("blur", onLeave)
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      themeObserver.disconnect()
      window.removeEventListener("resize", resize)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onMove)
      document.removeEventListener("pointerleave", onLeave)
      window.removeEventListener("blur", onLeave)
    }
  }, [variant])

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}

const VARIANTS: BackdropVariant[] = ["ola", "baldosas", "puntos", "linterna"]

/**
 * Temporary: lets the four options be tried with `?fondo=<variante>` before
 * one is chosen. Without the parameter it keeps today's static dot pattern.
 */
export function AuthBackdropPreview() {
  const [variant, setVariant] = useState<BackdropVariant | null>(null)
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("fondo")
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after hydration
    if (value && (VARIANTS as string[]).includes(value)) setVariant(value as BackdropVariant)
  }, [])
  if (variant) return <AuthBackdrop variant={variant} />
  return (
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(60,45,30,0.09)_1px,transparent_0)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
  )
}
