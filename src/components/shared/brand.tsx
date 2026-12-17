import Link from "next/link"
import { cn } from "@/lib/utils"

/** Platform logo (provisional name: the commercial name is still pending). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground", className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
        <path d="M9.5 13.5c.6 1 1.4 1.5 2.5 1.5s1.9-.5 2.5-1.5" />
      </svg>
    </span>
  )
}

export function BrandLogo({ href = "/", className, inverted = false }: { href?: string; className?: string; inverted?: boolean }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", inverted ? "text-white" : "text-foreground", className)}>
      <BrandMark />
      <span>ShopNow</span>
    </Link>
  )
}

/** Monogram used for each tenant store (no uploaded logo in the prototype). */
export function StoreMonogram({ name, color, className }: { name: string; color: string; className?: string }) {
  const letters = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
  return (
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white", className)} style={{ backgroundColor: color }} aria-hidden>
      {letters}
    </span>
  )
}
