"use client"

import { useEffect, useRef, useMemo } from "react"
import Link from "next/link"
import { ArrowRight, Hand } from "lucide-react"
import { Button } from "@/components/ui/button"
import { GarmentArt } from "@/components/shared/garment-art"
import { formatMoney } from "@/lib/format"
import type { Product, Store } from "@/types/domain"
import { productPhoto } from "@/modules/products/domain/variants"

interface HeroWallProps {
  store: Store
  slug: string
  products: Product[]
}

/** Horizontal gap between neighbouring cards, in px along the wall. */
const GAP = 16
/** Cards beyond this angle are hidden (and not focusable). */
const MAX_VISIBLE = 78
/** Idle drift in degrees per second. */
const DRIFT = 4

/**
 * Storefront hero inspired by the "Work Wall Hero" on 21st.dev: a serif
 * headline above a concave 3D wall of products, small in the centre and
 * tall at the edges. The wall drifts slowly, can be dragged or swiped with
 * inertia, pauses on hover/focus and stays still for reduced motion.
 */
// Con pocas prendas el muro se vería vacío: se repiten hasta llenar el arco.
const MIN_WALL_ITEMS = 12

export function HeroWall({ store, slug, products: source }: HeroWallProps) {
  const products = useMemo(() => {
    if (source.length === 0 || source.length >= MIN_WALL_ITEMS) return source
    const times = Math.ceil(MIN_WALL_ITEMS / source.length)
    return Array.from({ length: times * source.length }, (_, i) => source[i % source.length])
  }, [source])
  const stageRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<(HTMLLIElement | null)[]>([])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage || products.length === 0) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let step = 15
    let span = products.length * step

    let offset = 0
    let velocity = 0
    let dragging = false
    let paused = false
    let lastX = 0
    let lastT = 0
    let moved = 0
    let frame = 0
    let prev = performance.now()

    const wrap = (deg: number) => ((((deg + span / 2) % span) + span) % span) - span / 2

    function layout() {
      const width = stage!.clientWidth
      const radius = Math.max(width * 0.5, 300)
      const cardWidth = cardRefs.current[0]?.offsetWidth ?? 190
      step = (((cardWidth + GAP) / radius) * 180) / Math.PI
      span = products.length * step
      cardRefs.current.forEach((el, i) => {
        if (!el) return
        const theta = wrap(i * step + offset)
        const rad = (theta * Math.PI) / 180
        const visible = Math.abs(theta) <= MAX_VISIBLE
        el.style.visibility = visible ? "visible" : "hidden"
        if (!visible) return
        const x = Math.sin(rad) * radius
        const z = (1 - Math.cos(rad)) * radius * 0.9
        el.style.transform = `translate3d(${x}px, 0, ${z}px) rotateY(${-theta}deg)`
        el.style.zIndex = String(Math.round(z))
        el.style.opacity = String(Math.min(1, (MAX_VISIBLE - Math.abs(theta)) / 12))
      })
    }

    function tick(now: number) {
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      if (!dragging) {
        if (Math.abs(velocity) > 0.5) {
          offset += velocity * dt
          velocity *= Math.pow(0.04, dt)
        } else if (!reduced && !paused) {
          offset -= DRIFT * dt
        }
      }
      layout()
      frame = requestAnimationFrame(tick)
    }

    const degPerPx = () => 70 / stage.clientWidth

    function onDown(e: PointerEvent) {
      dragging = true
      moved = 0
      velocity = 0
      lastX = e.clientX
      lastT = performance.now()
    }
    function onMove(e: PointerEvent) {
      if (!dragging) return
      const dx = e.clientX - lastX
      const now = performance.now()
      moved += Math.abs(dx)
      offset += dx * degPerPx()
      velocity = ((dx * degPerPx()) / Math.max(1, now - lastT)) * 1000
      lastX = e.clientX
      lastT = now
    }
    function onUp() {
      dragging = false
    }
    function onClickCapture(e: MouseEvent) {
      if (moved > 6) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") velocity = 60
      if (e.key === "ArrowRight") velocity = -60
    }
    const pause = () => (paused = true)
    const resume = () => (paused = false)

    stage.addEventListener("pointerdown", onDown)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    stage.addEventListener("click", onClickCapture, true)
    stage.addEventListener("keydown", onKey)
    stage.addEventListener("pointerenter", pause)
    stage.addEventListener("pointerleave", resume)
    stage.addEventListener("focusin", pause)
    stage.addEventListener("focusout", resume)

    layout()
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      stage.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      stage.removeEventListener("click", onClickCapture, true)
      stage.removeEventListener("keydown", onKey)
      stage.removeEventListener("pointerenter", pause)
      stage.removeEventListener("pointerleave", resume)
      stage.removeEventListener("focusin", pause)
      stage.removeEventListener("focusout", resume)
    }
  }, [products.length])

  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-title">
      <div className="relative mx-auto max-w-3xl px-4 pt-12 text-center sm:px-6 sm:pt-16">
        <p className="text-xs font-medium tracking-[0.25em] text-[var(--brand-ink)] uppercase">Nueva temporada</p>
        <h1 id="hero-title" className="mt-4 font-display text-[2.5rem] leading-[1.02] font-medium tracking-tight text-balance sm:text-6xl md:text-[4.25rem]">
          {store.tagline}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-pretty text-foreground/75 sm:text-lg">{store.description}</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" className="h-12 rounded-full bg-[var(--brand)] px-7 text-white hover:bg-[var(--brand)]/90" asChild>
            <Link href={`/shop/${slug}/catalog`}>
              Ver la colección <ArrowRight />
            </Link>
          </Button>
          <Button size="lg" variant="outline" className="h-12 rounded-full bg-card/70 px-7" asChild>
            <Link href="#new">Recién llegados</Link>
          </Button>
        </div>
      </div>

      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carrusel"
        aria-label="Galería de productos. Desliza o usa las flechas para girar."
        tabIndex={0}
        className="relative mx-auto mt-6 h-[300px] w-full max-w-[1600px] cursor-grab touch-pan-y overflow-hidden select-none [perspective:900px] active:cursor-grabbing focus-visible:outline-none sm:mt-4 sm:h-[440px] sm:[perspective:1300px]"
      >
        <ul className="absolute top-1/2 left-1/2 [transform-style:preserve-3d]">
          {products.map((p, i) => (
            <li
              key={`${p.id}-${i}`}
              ref={(el) => {
                cardRefs.current[i] = el
              }}
              className="absolute -top-[95px] -left-[60px] w-[120px] will-change-transform sm:-top-[150px] sm:-left-[95px] sm:w-[190px]"
            >
              <Link href={`/shop/${slug}/product/${p.id}`} draggable={false} className="group block overflow-hidden rounded-xl bg-card shadow-[0_18px_40px_-18px_rgba(0,0,0,0.35)] ring-1 ring-foreground/5">
                <GarmentArt glyph={p.glyph} tone={p.images[0].tone} src={productPhoto(p)} label={p.name} className="aspect-[4/5] w-full rounded-none" />
                <span className="flex items-center justify-between gap-2 px-2.5 py-2 text-[11px] sm:text-xs">
                  <span className="truncate font-medium text-foreground group-hover:underline">{p.name}</span>
                  <span className="hidden shrink-0 text-muted-foreground tabular sm:inline">{formatMoney(p.price)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <p className="flex items-center justify-center gap-1.5 pb-8 text-xs text-muted-foreground">
        <Hand className="size-3.5" aria-hidden /> Desliza para explorar
      </p>
    </section>
  )
}
