"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Plus, X } from "lucide-react"
import { toast } from "sonner"
import { GarmentArt } from "@/components/shared/garment-art"
import { formatMoney } from "@/lib/format"
import { DEMO_NOW } from "@/lib/demo-clock"
import { cn } from "@/lib/utils"
import { sortBySize } from "@/modules/products/domain/variants"
import { useCart, useCartStore } from "@/stores/cart-store"
import type { Product, Variant } from "@/types/domain"
import { isNew } from "../domain/catalog"

interface ProductCardProps {
  product: Product
  variants: Variant[]
  availability: Map<string, number>
  slug: string
  badge?: string
}

/**
 * Storefront product card inspired by the "Product Reveal Card" on 21st.dev:
 * hovering (or tapping + on touch screens) reveals a second image and a quick
 * add panel with the sizes available for the selected colour.
 */
export function ProductCard({ product, variants, availability, slug, badge }: ProductCardProps) {
  const router = useRouter()
  const cart = useCart(slug)
  const add = useCartStore((s) => s.add)
  const colors = [...new Map(variants.map((v) => [v.color, v.colorHex])).entries()]
  const [color, setColor] = useState(colors[0]?.[0] ?? "")
  const [open, setOpen] = useState(false)

  const left = (v: Variant) => Math.max((availability.get(v.id) ?? 0) - (cart.find((l) => l.variantId === v.id)?.quantity ?? 0), 0)
  const soldOut = variants.every((v) => (availability.get(v.id) ?? 0) <= 0)
  const sizes = sortBySize(variants.filter((v) => v.color === color))
  const label = soldOut ? "Agotado" : (badge ?? (isNew(product, DEMO_NOW) ? "Nuevo" : undefined))
  const href = `/shop/${slug}/product/${product.id}`
  const photos = product.images.filter((img) => img.url)
  const front = photos[0] ?? product.images[0]
  const back = photos.length > 0 ? (photos[1] ?? photos[0]) : (product.images[1] ?? product.images[0])

  function quickAdd(v: Variant) {
    add(slug, v.id, 1)
    setOpen(false)
    toast.success("Agregado a tu carrito", {
      description: `${product.name} · ${v.color}${v.size === "Única" ? "" : ` · Talla ${v.size}`}`,
      action: { label: "Ver carrito", onClick: () => router.push(`/shop/${slug}/cart`) },
    })
  }

  return (
    <div className="group/card relative">
      <div className="relative overflow-hidden rounded-xl bg-card ring-1 ring-foreground/5">
        <Link href={href} className="block focus-visible:outline-none" aria-label={product.name}>
          <GarmentArt glyph={product.glyph} tone={front.tone} src={front.url} label={product.name} className="aspect-[4/5] w-full rounded-none transition duration-500 group-hover/card:scale-[1.04]" />
          <GarmentArt
            glyph={product.glyph}
            tone={back.tone}
            src={back.url}
            label={`${product.name}, otra vista`}
            className="absolute inset-0 aspect-[4/5] w-full rounded-none opacity-0 transition duration-500 group-hover/card:scale-[1.04] group-hover/card:opacity-100"
          />
        </Link>

        {label ? (
          <span className={cn("pointer-events-none absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium", soldOut ? "bg-card/90 text-foreground/75" : "bg-[var(--brand)] text-white")}>{label}</span>
        ) : null}

        {!soldOut ? (
          <>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? "Cerrar agregado rápido" : `Agregar rápido ${product.name}`}
              className="absolute right-2.5 bottom-2.5 z-10 flex size-9 items-center justify-center rounded-full bg-card/95 shadow-sm ring-1 ring-foreground/10 md:hidden"
            >
              {open ? <X className="size-4" /> : <Plus className="size-4" />}
            </button>
            <div
              className={cn(
                "absolute inset-x-2 bottom-2 rounded-lg bg-card/95 p-2.5 shadow-lg ring-1 ring-foreground/5 backdrop-blur transition duration-300",
                open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
                "md:group-focus-within/card:pointer-events-auto md:group-focus-within/card:translate-y-0 md:group-focus-within/card:opacity-100 md:group-hover/card:pointer-events-auto md:group-hover/card:translate-y-0 md:group-hover/card:opacity-100",
                open && "pr-12 md:pr-2.5",
              )}
            >
              <p className="truncate text-[11px] font-medium text-muted-foreground"><span className="hidden md:inline">Agregar rápido · </span>{color}</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {sizes.map((v) => {
                  const stock = left(v)
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={stock <= 0}
                      onClick={() => quickAdd(v)}
                      title={stock <= 0 ? "Sin unidades" : stock <= 2 ? `Últimas ${stock}` : undefined}
                      className="h-7 min-w-8 rounded-md border border-foreground/10 bg-card px-2 text-xs font-medium transition hover:border-[var(--brand)] hover:bg-[var(--brand)] hover:text-white disabled:cursor-not-allowed disabled:text-muted-foreground/60 disabled:line-through disabled:hover:border-foreground/10 disabled:hover:bg-card"
                    >
                      {v.size === "Única" ? "Agregar" : v.size}
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        ) : null}
      </div>

      <div className="mt-3 space-y-1">
        <Link href={href} className="block text-sm leading-snug font-medium hover:underline">{product.name}</Link>
        <p className="tabular text-sm text-foreground/75">{formatMoney(product.price)}</p>
        {colors.length > 0 ? (
          <div className="flex gap-1.5 pt-0.5" role="radiogroup" aria-label="Color">
            {colors.map(([name, hex]) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={color === name}
                aria-label={name}
                title={name}
                onClick={() => setColor(name)}
                className={cn("size-4 rounded-full ring-1 ring-foreground/15 ring-offset-2 ring-offset-background transition", color === name && "ring-2 ring-foreground")}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
