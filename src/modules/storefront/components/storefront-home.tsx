"use client"

import { isBackendEnabled } from "@/lib/supabase/config"
import Link from "next/link"
import { MessageCircle, ShoppingBag, Truck } from "lucide-react"
import { GarmentArt } from "@/components/shared/garment-art"
import { useStorefront } from "./use-storefront"
import { ProductCard } from "./product-card"
import { productGridClass } from "./product-grid"
import { cn } from "@/lib/utils"
import { HeroWall } from "./hero-wall"
import { isNew } from "../domain/catalog"
import { DEMO_NOW } from "@/lib/demo-clock"
import { productPhoto } from "@/modules/products/domain/variants"

const CATEGORY_COLS: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-5", 6: "sm:grid-cols-3 lg:grid-cols-6" }

export function StorefrontHome({ slug }: { slug: string }) {
  const { store, products, variants, categories, availability } = useStorefront(slug)
  if (!store) return null
  // En tiendas pequeñas (4 prendas o menos) todo va en "Recién llegados" para no repetir prendas.
  const featured = products.length > 4 ? products.filter((p) => p.featured).slice(0, 5) : []
  // Recién llegados no repite lo que ya sale en favoritos (en tiendas pequeñas serían las mismas prendas).
  const byDate = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const unseen = byDate.filter((p) => !featured.includes(p))
  const newest = (unseen.length > 0 ? unseen : byDate).slice(0, 5)
  // Solo categorías con prendas; con una sola, la sección no aporta y se oculta.
  const shopCategories = categories.filter((c) => products.some((p) => p.categoryId === c.id))

  if (products.length === 0) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl font-semibold">{store.name}</h1>
        <p className="mt-3 text-foreground/75">{store.description}</p>
        <p className="mt-8 rounded-md border border-dashed border-foreground/10 p-6 text-sm text-muted-foreground">Esta tienda aún no publica productos en su catálogo.{isBackendEnabled ? " Vuelve pronto." : " En el prototipo solo Casa Olivo tiene catálogo de ejemplo."}</p>
      </section>
    )
  }

  return (
    <>
      <HeroWall store={store} slug={slug} products={products} />

      {shopCategories.length > 1 ? <section className="shop-container" aria-labelledby="cats">
        <h2 id="cats" className="font-display text-2xl font-semibold">Compra por categoría</h2>
        <div className={cn("mt-4 flex gap-3 overflow-x-auto pb-2 sm:grid sm:overflow-visible", CATEGORY_COLS[Math.min(shopCategories.length, 6)])}>
          {shopCategories.map((c) => {
            const sample = products.find((p) => p.categoryId === c.id)
            return (
              <Link key={c.id} href={`/shop/${slug}/catalog?cat=${c.slug}`} className="group w-36 shrink-0 sm:w-auto">
                {sample ? <GarmentArt src={productPhoto(sample)} glyph={sample.glyph} tone={sample.images[sample.images.length > 2 ? 1 : 0].tone} label={c.name} className="aspect-square w-full" /> : null}
                <p className="mt-2 text-sm font-medium group-hover:underline">{c.name}</p>
              </Link>
            )
          })}
        </div>
      </section> : null}

      {featured.length > 0 ? <section className="shop-container mt-14" aria-labelledby="featured">
        <div className="flex items-end justify-between">
          <h2 id="featured" className="font-display text-2xl font-semibold">Favoritos de la casa</h2>
          <Link href={`/shop/${slug}/catalog`} className="text-sm underline-offset-4 hover:underline">Ver todo</Link>
        </div>
        <div className={cn("mt-5", productGridClass(featured.length, { maxCols5: true }))}>
          {featured.map((p) => <ProductCard key={p.id} product={p} variants={variants.filter((v) => v.productId === p.id)} availability={availability} slug={slug} />)}
        </div>
      </section> : null}

      <section className="shop-container mt-14">
        <div className="grid grid-cols-1 gap-6 rounded-lg bg-card p-6 ring-1 ring-foreground/5 sm:grid-cols-3 sm:p-8">
          {[
            { icon: ShoppingBag, title: "1. Elige tus prendas", text: "Selecciona talla, color y cantidad. Puedes revisar la disponibilidad en cada producto." },
            { icon: MessageCircle, title: "2. Envía tu pedido", text: "Déjanos tus datos. Confirmamos disponibilidad y forma de pago por WhatsApp." },
            { icon: Truck, title: "3. Recibe o recoge", text: `Enviamos a domicilio en ${store.city} o recoges en la tienda.` },
          ].map((step) => (
            <div key={step.title}>
              <step.icon className="size-5 text-[var(--brand-ink)]" aria-hidden />
              <p className="mt-3 font-medium">{step.title}</p>
              <p className="mt-1 text-sm text-foreground/75">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="new" className="shop-container mt-14 scroll-mt-24" aria-labelledby="new-title">
        <h2 id="new-title" className="font-display text-2xl font-semibold">Recién llegados</h2>
        <div className={cn("mt-5", productGridClass(newest.length, { maxCols5: true }))}>
          {newest.map((p) => <ProductCard key={p.id} product={p} variants={variants.filter((v) => v.productId === p.id)} availability={availability} slug={slug} badge={isNew(p, DEMO_NOW) ? "Nuevo" : undefined} />)}
        </div>
      </section>
    </>
  )
}
