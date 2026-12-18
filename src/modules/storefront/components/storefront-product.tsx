"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronRight, Minus, Plus, RotateCcw, ShoppingBag, Truck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { GarmentArt } from "@/components/shared/garment-art"
import { EmptyState } from "@/components/shared/empty-state"
import { useCart, useCartStore } from "@/stores/cart-store"
import { formatMoney } from "@/lib/format"
import { sortBySize } from "@/modules/products/domain/variants"
import { useStorefront } from "./use-storefront"
import { ProductCard } from "./product-card"
import { cn } from "@/lib/utils"

export function StorefrontProduct({ slug, id }: { slug: string; id: string }) {
  const { products, variants, categories, availability } = useStorefront(slug)
  const product = products.find((p) => p.id === id)
  const productVariants = variants.filter((v) => v.productId === id)
  const colors = [...new Map(productVariants.map((v) => [v.color, v.colorHex])).entries()]
  const [color, setColor] = useState(colors[0]?.[0] ?? "")
  const [variantId, setVariantId] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const [image, setImage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const cart = useCart(slug)
  const add = useCartStore((s) => s.add)
  const router = useRouter()

  if (!product) {
    return <div className="mx-auto max-w-xl py-24"><EmptyState title="Producto no disponible" description="Puede que ya no esté a la venta." action={<Button asChild variant="outline"><Link href={`/shop/${slug}/catalog`}>Ver catálogo</Link></Button>} /></div>
  }

  const sizes = sortBySize(productVariants.filter((v) => v.color === color))
  const selected = productVariants.find((v) => v.id === variantId)
  const inCart = cart.find((l) => l.variantId === variantId)?.quantity ?? 0
  const maxQty = selected ? Math.max((availability.get(selected.id) ?? 0) - inCart, 0) : 0
  const category = categories.find((c) => c.id === product.categoryId)
  const related = products.filter((p) => p.categoryId === product.categoryId && p.id !== product.id).slice(0, 5)
  const gallery = product.images.filter((img) => img.url || img.label === color || img.label === "Detalle")
  const shownImage = gallery[Math.min(image, gallery.length - 1)] ?? product.images[0]
  const singleSize = sizes.length === 1 && sizes[0].size === "Única"

  function handleAdd() {
    const target = singleSize ? sizes[0] : selected
    if (!target) { setError("Selecciona una talla."); return }
    const left = (availability.get(target.id) ?? 0) - (cart.find((l) => l.variantId === target.id)?.quantity ?? 0)
    if (left < qty) { setError(left <= 0 ? "No quedan más unidades disponibles de esta talla." : `Solo quedan ${left} unidades.`); return }
    add(slug, target.id, qty)
    setError(null)
    toast.success("Agregado a tu carrito", { description: `${product!.name} · ${target.color}${target.size === "Única" ? "" : ` · Talla ${target.size}`}`, action: { label: "Ver carrito", onClick: () => router.push(`/shop/${slug}/cart`) } })
  }

  return (
    <div className="shop-container py-6">
      <nav aria-label="Ruta" className="mb-4 flex items-center gap-1 text-xs text-muted-foreground">
        <Link href={`/shop/${slug}`} className="hover:underline">Inicio</Link><ChevronRight className="size-3" aria-hidden />
        <Link href={`/shop/${slug}/catalog?cat=${category?.slug}`} className="hover:underline">{category?.name}</Link><ChevronRight className="size-3" aria-hidden />
        <span className="text-foreground/75">{product.name}</span>
      </nav>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:gap-16 2xl:grid-cols-[minmax(0,680px)_minmax(0,1fr)] 2xl:gap-24">
        <div>
          <GarmentArt glyph={product.glyph} tone={shownImage.tone} src={shownImage.url} label={`${product.name} ${shownImage.label}`} className="aspect-[4/5] w-full rounded-lg" />
          <div className="mt-3 grid grid-cols-5 gap-2">
            {gallery.map((img, i) => (
              <button key={img.id} type="button" onClick={() => setImage(i)} aria-label={`Ver imagen ${i + 1}`} aria-pressed={i === image} className={cn("rounded-md ring-offset-2 ring-offset-background", i === image ? "ring-2 ring-[var(--brand)]" : "opacity-80 hover:opacity-100")}>
                <GarmentArt glyph={product.glyph} tone={img.tone} src={img.url} className="aspect-square w-full" />
              </button>
            ))}
          </div>
        </div>
        <div className="lg:max-w-xl lg:pt-2">
          <h1 className="font-display text-3xl leading-tight font-semibold sm:text-4xl">{product.name}</h1>
          <p className="tabular mt-2 text-xl">{formatMoney(product.price)}</p>
          <p className="mt-4 leading-relaxed text-foreground/75">{product.description}</p>

          <div className="mt-6">
            <p className="mb-2 text-sm">Color: <span className="font-medium">{color}</span></p>
            <div className="flex gap-2" role="radiogroup" aria-label="Color">
              {colors.map(([name, hex]) => (
                <button key={name} type="button" role="radio" aria-checked={color === name} aria-label={name} title={name} onClick={() => { setColor(name); setVariantId(null); setImage(0); setError(null) }} className={cn("size-9 rounded-full ring-1 ring-foreground/15 ring-offset-2 ring-offset-background", color === name && "ring-2 ring-[var(--brand)]")} style={{ backgroundColor: hex }} />
              ))}
            </div>
          </div>

          {!singleSize ? (
            <div className="mt-5">
              <p className="mb-2 text-sm">Talla{selected ? <>: <span className="font-medium">{selected.size}</span></> : null}</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Talla">
                {sizes.map((v) => {
                  const avail = availability.get(v.id) ?? 0
                  return (
                    <button key={v.id} type="button" role="radio" aria-checked={variantId === v.id} disabled={avail <= 0} onClick={() => { setVariantId(v.id); setQty(1); setError(null) }} className={cn("relative h-11 min-w-12 rounded-md border border-foreground/15 bg-card px-3 text-sm transition hover:border-foreground/40 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:line-through", variantId === v.id && "border-[var(--brand)] bg-[var(--brand)] text-white hover:border-[var(--brand)]")}>
                      {v.size}
                    </button>
                  )
                })}
              </div>
              {selected && (availability.get(selected.id) ?? 0) <= 3 ? <p className="mt-2 text-xs text-warning">¡Últimas {availability.get(selected.id)} unidades!</p> : null}
            </div>
          ) : null}

          <div className="mt-6 flex items-center gap-3">
            <div className="flex h-11 items-center rounded-md border border-foreground/15 bg-card">
              <button type="button" className="px-3 disabled:opacity-40" aria-label="Menos" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}><Minus className="size-4" /></button>
              <span className="tabular w-8 text-center text-sm" aria-live="polite">{qty}</span>
              <button type="button" className="px-3 disabled:opacity-40" aria-label="Más" onClick={() => setQty((q) => q + 1)} disabled={Boolean(selected) && qty >= maxQty}><Plus className="size-4" /></button>
            </div>
            <Button size="lg" className="h-11 flex-1 bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" onClick={handleAdd}>
              <ShoppingBag /> Agregar al carrito
            </Button>
          </div>
          {error ? <p role="alert" className="mt-2 text-sm text-danger">{error}</p> : null}
          <p className="mt-2 text-xs text-muted-foreground">La disponibilidad se confirma al procesar tu pedido; agregar al carrito no aparta las prendas.</p>

          <ul className="mt-8 space-y-3 border-t border-foreground/10 pt-6 text-sm text-foreground/75">
            <li className="flex gap-3"><Truck className="size-4 shrink-0 text-[var(--brand-ink)]" aria-hidden /> Envío a domicilio por $ 12.000 o recoge gratis en la tienda.</li>
            <li className="flex gap-3"><RotateCcw className="size-4 shrink-0 text-[var(--brand-ink)]" aria-hidden /> Cambios dentro de los 30 días con etiqueta y comprobante.</li>
          </ul>
        </div>
      </div>
      {related.length > 0 ? (
        <section className="mt-16" aria-labelledby="related">
          <h2 id="related" className="font-display text-2xl font-semibold">También te puede gustar</h2>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 xl:grid-cols-5 xl:gap-x-6 [&>*:nth-child(5)]:hidden xl:[&>*:nth-child(5)]:block">
            {related.map((p) => <ProductCard key={p.id} product={p} variants={variants.filter((v) => v.productId === p.id)} availability={availability} slug={slug} />)}
          </div>
        </section>
      ) : null}
    </div>
  )
}
