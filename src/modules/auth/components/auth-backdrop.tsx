"use client"

import { useEffect, useRef } from "react"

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
 * "Magnetic dots" background for the auth screens, inspired by the Dot Grid
 * backgrounds on 21st.dev: a dot grid behind the glass card whose dots near
 * the pointer grow, move aside and take the accent color. Follows the mouse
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
    const pointer: Pointer = { x: -9999, y: -9999, active: false }
    const smooth = { x: -9999, y: -9999 }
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

    const drawDots = () => {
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

    const frame = (now: number) => {
      t = now
      ctx.clearRect(0, 0, w, h)
      drawDots()
      if (!reduced) raf = requestAnimationFrame(frame)
    }

    // With reduced motion nothing loops, so repaint after a theme or size change.
    const repaint = (update: () => void) => () => {
      update()
      if (reduced) frame(t)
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

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_85%)]" />
}

