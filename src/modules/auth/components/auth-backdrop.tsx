"use client"

import { useEffect, useRef, useState } from "react"

export type BackdropVariant = "agua" | "malla" | "hilos" | "costura"

const VARIANTS: BackdropVariant[] = ["agua", "malla", "hilos", "costura"]

/** Reads a CSS color variable and returns it as [r, g, b]. */
function readRgb(el: Element, name: string, fallback: string): [number, number, number] {
  const probe = document.createElement("span")
  probe.style.color = `var(${name}, ${fallback})`
  el.appendChild(probe)
  const m = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0]
  probe.remove()
  return [m[0], m[1], m[2]]
}

type Ctx = {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  t: number
  dt: number
  ink: string
  accent: string
  accentRgb: [number, number, number]
  /** Smoothed pointer (or a wandering point when idle). */
  fx: number
  fy: number
  /** Pointer speed in px per frame. */
  speed: number
  active: boolean
  clicks: { x: number; y: number; t: number }[]
}

type Effect = { resize?: (c: Ctx) => void; draw: (c: Ctx) => void }

/* 1. Agua: a water surface; the pointer leaves a wake, a click drops a stone. */
function agua(): Effect {
  const cell = 7
  let cols = 0
  let rows = 0
  let a = new Float32Array(0)
  let b = new Float32Array(0)
  let off: HTMLCanvasElement | null = null
  let img: ImageData | null = null
  let lastDrop = 0
  const drop = (x: number, y: number, r: number, s: number) => {
    const cx = Math.floor(x / cell) + 1
    const cy = Math.floor(y / cell) + 1
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const xx = cx + i
        const yy = cy + j
        if (xx < 1 || yy < 1 || xx >= cols - 1 || yy >= rows - 1) continue
        const d = Math.hypot(i, j) / r
        if (d <= 1) a[yy * cols + xx] += s * (1 - d * d)
      }
  }
  return {
    resize({ w, h }) {
      cols = Math.ceil(w / cell) + 2
      rows = Math.ceil(h / cell) + 2
      a = new Float32Array(cols * rows)
      b = new Float32Array(cols * rows)
      off = document.createElement("canvas")
      off.width = cols
      off.height = rows
      img = off.getContext("2d")!.createImageData(cols, rows)
    },
    draw(c) {
      if (!off || !img) return
      if (c.active && c.speed > 0.5) drop(c.fx, c.fy, 2, Math.min(c.speed, 16) * 0.35)
      if (!c.active && c.t - lastDrop > 1400) {
        lastDrop = c.t
        drop(Math.random() * c.w, Math.random() * c.h, 3, 8)
      }
      for (const k of c.clicks) if (c.t - k.t < 20) drop(k.x, k.y, 4, 30)
      for (let y = 1; y < rows - 1; y++)
        for (let x = 1; x < cols - 1; x++) {
          const i = y * cols + x
          b[i] = ((a[i - 1] + a[i + 1] + a[i - cols] + a[i + cols]) / 2 - b[i]) * 0.965
        }
      const tmp = a
      a = b
      b = tmp
      const [ar, ag, ab] = c.accentRgb
      const d = img.data
      for (let i = cols; i < cols * (rows - 1); i++) {
        const s = a[i + 1] - a[i - 1] + a[i + cols] - a[i - cols]
        const p = i * 4
        const light = s > 0
        d[p] = light ? 255 : ar
        d[p + 1] = light ? 255 : ag
        d[p + 2] = light ? 255 : ab
        d[p + 3] = Math.min(110, Math.abs(s) * 6)
      }
      off.getContext("2d")!.putImageData(img, 0, 0)
      c.ctx.imageSmoothingEnabled = true
      c.ctx.drawImage(off, -cell, -cell, cols * cell, rows * cell)
    },
  }
}

/* 2. Malla: a fine grid that bends like a lens around the pointer; clicks send a ring. */
function malla(): Effect {
  const gap = 52
  const step = 10
  const warp = (c: Ctx, x: number, y: number) => {
    const ex = x - c.fx
    const ey = y - c.fy
    const k = Math.max(0, 1 - Math.hypot(ex, ey) / 260)
    let dx = -ex * k * k * 0.35
    let dy = -ey * k * k * 0.35
    for (const cl of c.clicks) {
      const age = (c.t - cl.t) / 1000
      const cd = Math.hypot(x - cl.x, y - cl.y) || 1
      const band = Math.max(0, 1 - Math.abs(cd - age * 520) / 60) * Math.max(0, 1 - age / 1.4)
      dx += ((x - cl.x) / cd) * band * 16
      dy += ((y - cl.y) / cd) * band * 16
    }
    dy += Math.sin(x * 0.004 + c.t * 0.0006) * 4
    return [x + dx, y + dy, k] as const
  }
  return {
    draw(c) {
      const { ctx, w, h } = c
      ctx.lineWidth = 1
      const line = (pts: (readonly [number, number, number])[]) => {
        for (let i = 1; i < pts.length; i++) {
          const k = Math.max(pts[i - 1][2], pts[i][2])
          ctx.strokeStyle = k > 0.05 ? `rgba(${c.accent}, ${0.12 + k * 0.7})` : `rgba(${c.ink}, 0.09)`
          ctx.beginPath()
          ctx.moveTo(pts[i - 1][0], pts[i - 1][1])
          ctx.lineTo(pts[i][0], pts[i][1])
          ctx.stroke()
        }
      }
      const ox = (w % gap) / 2
      const oy = (h % gap) / 2
      for (let x = ox; x <= w; x += gap) {
        const pts = []
        for (let y = -step; y <= h + step; y += step) pts.push(warp(c, x, y))
        line(pts)
      }
      for (let y = oy; y <= h; y += gap) {
        const pts = []
        for (let x = -step; x <= w + step; x += step) pts.push(warp(c, x, y))
        line(pts)
      }
      for (let x = ox; x <= w; x += gap)
        for (let y = oy; y <= h; y += gap) {
          const [px, py, k] = warp(c, x, y)
          if (k < 0.1) continue
          ctx.fillStyle = `rgba(${c.accent}, ${k})`
          ctx.beginPath()
          ctx.arc(px, py, 1.5 + k * 2, 0, Math.PI * 2)
          ctx.fill()
        }
    },
  }
}

/* 3. Hilos: horizontal threads that the pointer plucks and that settle back. */
function hilos(): Effect {
  const gapY = 26
  const gapX = 12
  let lines: { y: number; off: Float32Array; vel: Float32Array }[] = []
  return {
    resize({ w, h }) {
      const n = Math.ceil(w / gapX) + 1
      lines = []
      for (let y = gapY / 2; y < h + gapY; y += gapY) lines.push({ y, off: new Float32Array(n), vel: new Float32Array(n) })
    },
    draw(c) {
      const { ctx } = c
      const radius = 110
      for (const l of lines) {
        const n = l.off.length
        for (let i = 0; i < n; i++) {
          const dx = i * gapX - c.fx
          const dy = l.y + l.off[i] - c.fy
          const d = Math.hypot(dx, dy)
          if (d < radius && c.speed > 0.2) {
            const k = 1 - d / radius
            l.vel[i] += (dy >= 0 ? 1 : -1) * k * k * 2.2
          }
          const left = i > 0 ? l.off[i - 1] : 0
          const right = i < n - 1 ? l.off[i + 1] : 0
          l.vel[i] += (left + right - 2 * l.off[i]) * 0.25 - l.off[i] * 0.02
          l.vel[i] *= 0.92
        }
        let energy = 0
        for (let i = 0; i < n; i++) {
          l.off[i] = Math.max(-40, Math.min(40, l.off[i] + l.vel[i]))
          energy = Math.max(energy, Math.abs(l.off[i]))
        }
        const k = Math.min(1, energy / 18)
        ctx.strokeStyle = k > 0.08 ? `rgba(${c.accent}, ${0.15 + k * 0.6})` : `rgba(${c.ink}, 0.1)`
        ctx.lineWidth = 1 + k * 0.6
        ctx.beginPath()
        ctx.moveTo(0, l.y + l.off[0])
        for (let i = 1; i < n - 1; i++) {
          const x1 = i * gapX
          const y1 = l.y + l.off[i]
          const x2 = (i + 1) * gapX
          const y2 = l.y + l.off[i + 1]
          ctx.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2)
        }
        ctx.stroke()
      }
    },
  }
}

/* 4. Costura: line-art sewing items floating at different depths (parallax). */
type Shape = "percha" | "boton" | "tijeras" | "aguja" | "carrete" | "etiqueta"
function costura(): Effect {
  const shapes: Shape[] = ["percha", "boton", "tijeras", "aguja", "carrete", "etiqueta"]
  let items: { x: number; y: number; z: number; rot: number; spin: number; shape: Shape; lift: number }[] = []
  let px = 0
  let py = 0
  const icon = (ctx: CanvasRenderingContext2D, s: Shape) => {
    ctx.beginPath()
    switch (s) {
      case "percha":
        ctx.arc(0, -14, 4, Math.PI, Math.PI * 2.4)
        ctx.moveTo(0, -10)
        ctx.lineTo(-22, 6)
        ctx.lineTo(22, 6)
        ctx.closePath()
        break
      case "boton":
        ctx.arc(0, 0, 11, 0, Math.PI * 2)
        ctx.moveTo(4.5, 0)
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2)
        for (const [hx, hy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
          ctx.moveTo(hx + 0.9, hy)
          ctx.arc(hx, hy, 0.9, 0, Math.PI * 2)
        }
        break
      case "tijeras":
        ctx.moveTo(-1, 12)
        ctx.arc(-6, 12, 5, 0, Math.PI * 2)
        ctx.moveTo(11, 12)
        ctx.arc(6, 12, 5, 0, Math.PI * 2)
        ctx.moveTo(-4, 7)
        ctx.lineTo(6, -16)
        ctx.moveTo(4, 7)
        ctx.lineTo(-6, -16)
        break
      case "aguja":
        ctx.moveTo(-20, 8)
        ctx.lineTo(18, -8)
        ctx.moveTo(17.7, -6.5)
        ctx.ellipse(15.5, -6.5, 2.2, 1, -0.4, 0, Math.PI * 2)
        ctx.moveTo(16, -6)
        ctx.bezierCurveTo(26, 4, 2, 18, 14, 22)
        break
      case "carrete":
        ctx.rect(-10, -14, 20, 4)
        ctx.rect(-10, 10, 20, 4)
        for (let i = 0; i < 6; i++) {
          ctx.moveTo(-7, -8 + i * 3.4)
          ctx.lineTo(7, -8 + i * 3.4)
        }
        break
      case "etiqueta":
        ctx.moveTo(-10, -16)
        ctx.lineTo(10, -16)
        ctx.lineTo(10, 10)
        ctx.lineTo(0, 18)
        ctx.lineTo(-10, 10)
        ctx.closePath()
        ctx.moveTo(2.5, -10)
        ctx.arc(0, -10, 2.5, 0, Math.PI * 2)
        break
    }
    ctx.stroke()
  }
  return {
    resize({ w, h }) {
      const count = Math.round(Math.min(34, Math.max(14, (w * h) / 42000)))
      let seed = 7
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      items = Array.from({ length: count }, (_, i) => ({
        x: rnd() * w,
        y: rnd() * h,
        z: 0.9 + rnd() * 1,
        rot: rnd() * Math.PI * 2,
        spin: (rnd() - 0.5) * 0.0004,
        shape: shapes[i % shapes.length],
        lift: 0,
      }))
    },
    draw(c) {
      const { ctx, w, h } = c
      px += ((c.fx / w - 0.5) * 2 - px) * 0.06
      py += ((c.fy / h - 0.5) * 2 - py) * 0.06
      for (const it of items) {
        it.rot += it.spin * c.dt
        it.y -= it.z * 0.006 * c.dt
        if (it.y < -40) it.y = h + 40
        const x = it.x - px * 46 * it.z
        const y = it.y - py * 46 * it.z + Math.sin(c.t * 0.0008 + it.x) * 4 * it.z
        const target = c.active ? Math.max(0, 1 - Math.hypot(x - c.fx, y - c.fy) / 180) : 0
        it.lift += (target - it.lift) * 0.08
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(it.rot + it.lift * 0.5)
        const s = it.z * (1 + it.lift * 0.45)
        ctx.scale(s, s)
        ctx.lineWidth = 1.4 / s
        ctx.lineCap = "round"
        ctx.lineJoin = "round"
        ctx.strokeStyle = it.lift > 0.05 ? `rgba(${c.accent}, ${0.35 + it.lift * 0.6})` : `rgba(${c.ink}, ${0.14 + it.z * 0.1})`
        icon(ctx, it.shape)
        ctx.restore()
      }
    },
  }
}

const EFFECTS: Record<BackdropVariant, () => Effect> = { agua, malla, hilos, costura }

/**
 * Interactive background for the auth screens, drawn on a canvas behind the
 * glass card. Follows the mouse or a touch drag; without a pointer a slow
 * wandering focus keeps it alive, and with reduced motion it stays still.
 */
export function AuthBackdrop({ variant }: { variant: BackdropVariant }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const effect = EFFECTS[variant]()
    const pointer = { x: 0, y: 0, active: false }
    const c: Ctx = {
      ctx, w: 0, h: 0, t: 0, dt: 16, ink: "", accent: "", accentRgb: [0, 0, 0],
      fx: -9999, fy: -9999, speed: 0, active: false, clicks: [],
    }
    let raf = 0
    let last = 0

    const readColors = () => {
      c.accentRgb = readRgb(canvas, "--highlight", "#4f6b57")
      c.ink = readRgb(canvas, "--foreground", "#222").join(", ")
      c.accent = c.accentRgb.join(", ")
    }
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      c.w = canvas.clientWidth
      c.h = canvas.clientHeight
      canvas.width = c.w * dpr
      canvas.height = c.h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      effect.resize?.(c)
    }
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      if (!pointer.active) {
        c.fx = pointer.x
        c.fy = pointer.y
      }
      pointer.active = true
    }
    const onDown = (e: PointerEvent) => {
      onMove(e)
      c.clicks.push({ x: pointer.x, y: pointer.y, t: c.t })
    }
    const onLeave = () => {
      pointer.active = false
    }

    const frame = (now: number) => {
      c.dt = last ? Math.min(50, now - last) : 16
      last = now
      c.t = now
      const prevX = c.fx
      const prevY = c.fy
      if (pointer.active) {
        c.fx += (pointer.x - c.fx) * 0.25
        c.fy += (pointer.y - c.fy) * 0.25
      } else {
        const tx = c.w * (0.5 + 0.34 * Math.sin(now * 0.00021))
        const ty = c.h * (0.5 + 0.3 * Math.sin(now * 0.00029 + 1))
        if (c.fx < -1000) {
          c.fx = tx
          c.fy = ty
        }
        c.fx += (tx - c.fx) * 0.03
        c.fy += (ty - c.fy) * 0.03
      }
      c.speed = prevX < -1000 ? 0 : Math.hypot(c.fx - prevX, c.fy - prevY)
      c.active = pointer.active
      c.clicks = c.clicks.filter((k) => now - k.t < 1600)
      ctx.clearRect(0, 0, c.w, c.h)
      effect.draw(c)
      if (!reduced) raf = requestAnimationFrame(frame)
    }
    // With reduced motion nothing loops, so repaint after a theme or size change.
    const repaint = (update: () => void) => () => {
      update()
      if (reduced) frame(c.t)
    }
    const onTheme = repaint(readColors)
    const onResize = repaint(resize)

    readColors()
    resize()
    const themeObserver = new MutationObserver(onTheme)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    window.addEventListener("resize", onResize)
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("pointerdown", onDown, { passive: true })
    document.addEventListener("pointerleave", onLeave)
    window.addEventListener("blur", onLeave)
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      themeObserver.disconnect()
      window.removeEventListener("resize", onResize)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onDown)
      document.removeEventListener("pointerleave", onLeave)
      window.removeEventListener("blur", onLeave)
    }
  }, [variant])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_center,black_50%,transparent_90%)]"
    />
  )
}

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
