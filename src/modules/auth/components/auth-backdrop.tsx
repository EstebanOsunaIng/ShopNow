"use client"

import { useEffect, useRef } from "react"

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
  /** Smoothed pointer (or a wandering point when idle). */
  fx: number
  fy: number
  active: boolean
}

type Effect = { resize?: (c: Ctx) => void; draw: (c: Ctx) => void }

/* Line-art sewing items floating at different depths (parallax). */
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

/**
 * Interactive background for the auth screens, inspired by the parallax and
 * cursor-follow backgrounds on 21st.dev: hangers, buttons, scissors, needles,
 * spools and tags drawn in fine lines drift at different depths, shift with
 * the pointer and grow and take the accent color near it. Follows the mouse
 * or a touch drag; without a pointer a slow wandering focus keeps it alive,
 * and with reduced motion it is drawn once and stays still.
 */
export function AuthBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const effect = costura()
    const pointer = { x: 0, y: 0, active: false }
    const c: Ctx = {
      ctx, w: 0, h: 0, t: 0, dt: 16, ink: "", accent: "",
      fx: -9999, fy: -9999, active: false,
    }
    let raf = 0
    let last = 0

    const readColors = () => {
      c.ink = readRgb(canvas, "--foreground", "#222").join(", ")
      c.accent = readRgb(canvas, "--highlight", "#4f6b57").join(", ")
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
    const onLeave = () => {
      pointer.active = false
    }

    const frame = (now: number) => {
      c.dt = last ? Math.min(50, now - last) : 16
      last = now
      c.t = now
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
      c.active = pointer.active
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
    window.addEventListener("pointerdown", onMove, { passive: true })
    document.addEventListener("pointerleave", onLeave)
    window.addEventListener("blur", onLeave)
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      themeObserver.disconnect()
      window.removeEventListener("resize", onResize)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerdown", onMove)
      document.removeEventListener("pointerleave", onLeave)
      window.removeEventListener("blur", onLeave)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_center,black_50%,transparent_90%)]"
    />
  )
}

