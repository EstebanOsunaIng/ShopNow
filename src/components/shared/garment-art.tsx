import Image from "next/image"
import type { GarmentGlyph } from "@/types/domain"
import { cn } from "@/lib/utils"

/**
 * Elegant offline placeholder for product photography: a tinted backdrop with a
 * line-art garment. Avoids broken external images during the prototype.
 */
const PATHS: Record<GarmentGlyph, string> = {
  shirt: "M17 8l-8 5 3 7 4-2v22h16V18l4 2 3-7-8-5c-1 3-4 5-7 5s-6-2-7-5z",
  dress: "M19 6h10l-1 6 3 6-3 3 8 21H12l8-21-3-3 3-6z",
  pants: "M14 7h20l2 35h-8l-4-24-4 24h-8z",
  jacket: "M18 7l-9 5-2 28h9V22l3 18h10l3-18v18h9l-2-28-9-5-6 12z",
  bag: "M10 17h28l-3 24H13zM18 17v-4a6 6 0 0112 0v4",
  shoe: "M8 30l2-14 8 2c2 5 8 8 14 8l8 2v6H8z",
  hat: "M6 32c6 3 30 3 36 0M14 31l2-15c2-3 14-3 16 0l2 15",
  accessory: "M8 14h32v6H8zM20 14v6M28 14v6M12 20l-2 20h8l4-20M36 20l2 20h-8l-4-20",
}

function readableInk(hex: string): string {
  const value = hex.replace("#", "")
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? "rgba(30,30,35,0.55)" : "rgba(255,255,255,0.75)"
}

interface GarmentArtProps {
  glyph: GarmentGlyph
  tone: string
  label?: string
  className?: string
  /** Shows the colour label in the corner (used in galleries) */
  showLabel?: boolean
  /** Real product photo; when present it replaces the illustration. */
  src?: string
}

export function GarmentArt({ glyph, tone, label, className, showLabel = false, src }: GarmentArtProps) {
  if (src) {
    return (
      <div className={cn("relative aspect-square overflow-hidden rounded-md bg-muted", className)}>
        {/* unoptimized: Storage already serves a compressed webp, and demo photos are local blob: URLs. */}
        <Image src={src} alt={label ?? "Foto del producto"} fill unoptimized sizes="(max-width: 768px) 50vw, 25vw" className="object-cover" />
        {showLabel && label ? (
          <span className="absolute bottom-2 left-2 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-neutral-700 backdrop-blur">{label}</span>
        ) : null}
      </div>
    )
  }
  const ink = readableInk(tone)
  return (
    <div
      role="img"
      aria-label={label ? `Imagen de demostración: ${label}` : "Imagen de demostración"}
      className={cn("relative flex aspect-square items-center justify-center overflow-hidden rounded-md", className)}
      style={{ background: `linear-gradient(155deg, ${tone} 0%, color-mix(in oklab, ${tone} 82%, black) 100%)` }}
    >
      <svg viewBox="0 0 48 48" className="h-1/2 w-1/2" fill="none" stroke={ink} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
        <path d={PATHS[glyph]} />
      </svg>
      {showLabel && label ? (
        <span className="absolute bottom-2 left-2 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-neutral-700 backdrop-blur">{label}</span>
      ) : null}
    </div>
  )
}
