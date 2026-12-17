"use client"

import Link from "next/link"
import { ArrowRight, MessageCircle, ShoppingBag, Truck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { GarmentArt } from "@/components/shared/garment-art"
import { useStorefront } from "./use-storefront"
import { ProductCard } from "./product-card"
import { isNew } from "../domain/catalog"
import { DEMO_NOW } from "@/lib/demo-clock"

export function StorefrontHome({ slug }: { slug: string }) {
  const { store, products, variants, categories, availability } = useStorefront(slug)
  if (!store) return null
  const featured = products.filter((p) => p.featured).slice(0, 4)
  const newest = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4)
  const hero = featured[0] ?? products[0]

  if (products.length === 0) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl font-semibold">{store.name}</h1>
        <p className="mt-3 text-neutral-600">{store.description}</p>
        <p className="mt-8 rounded-md border border-dashed border-black/10 p-6 text-sm text-neutral-500">Esta tienda aún no publica productos en su catálogo. En el prototipo solo Casa Olivo tiene catálogo de ejemplo.</p>
      </section>
    )
  }

  return (
    <>
      <section className="mx-auto grid grid-cols-1 max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 md:grid-cols-2 md:py-16">
        <div>
          <p className="text-xs font-medium tracking-[0.2em] text-[var(--brand)] uppercase">Nueva temporada</p>
          <h1 className="mt-3 font-display text-4xl leading-[1.05] font-semibold text-balance sm:text-5xl">{store.tagline}</h1>
          <p className="mt-4 max-w-md text-neutral-600">{store.description}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="lg" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" asChild><Link href={`/shop/${slug}/catalog`}>Ver catálogo <ArrowRight /></Link></Button>
            {hero ? <Button size="lg" variant="outline" asChild><Link href={`/shop/${slug}/product/${hero.id}`}>{hero.name}</Link></Button> : null}
          </div>
        </div>
        {hero ? (
          <div className="grid grid-cols-2 gap-3">
            <GarmentArt glyph={hero.glyph} tone={hero.images[0].tone} label={hero.name} className="col-span-1 row-span-2 aspect-[3/5] w-full" />
            {featured.slice(1, 3).map((p) => <GarmentArt key={p.id} glyph={p.glyph} tone={p.images[0].tone} label={p.name} className="w-full" />)}
          </div>
        ) : null}
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="cats">
        <h2 id="cats" className="font-display text-2xl font-semibold">Compra por categoría</h2>
        <div className="mt-4 flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-5 sm:overflow-visible">
          {categories.map((c) => {
            const sample = products.find((p) => p.categoryId === c.id)
            return (
              <Link key={c.id} href={`/shop/${slug}/catalog?cat=${c.slug}`} className="group w-36 shrink-0 sm:w-auto">
                {sample ? <GarmentArt glyph={sample.glyph} tone={sample.images[sample.images.length > 2 ? 1 : 0].tone} label={c.name} className="aspect-square w-full" /> : null}
                <p className="mt-2 text-sm font-medium group-hover:underline">{c.name}</p>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6" aria-labelledby="featured">
        <div className="flex items-end justify-between">
          <h2 id="featured" className="font-display text-2xl font-semibold">Favoritos de la casa</h2>
          <Link href={`/shop/${slug}/catalog`} className="text-sm underline-offset-4 hover:underline">Ver todo</Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {featured.map((p) => <ProductCard key={p.id} product={p} variants={variants.filter((v) => v.productId === p.id)} availability={availability} slug={slug} />)}
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-6 rounded-lg bg-white p-6 ring-1 ring-black/5 sm:grid-cols-3 sm:p-8">
          {[
            { icon: ShoppingBag, title: "1. Elige tus prendas", text: "Selecciona talla, color y cantidad. Puedes revisar la disponibilidad en cada producto." },
            { icon: MessageCircle, title: "2. Envía tu pedido", text: "Déjanos tus datos. Confirmamos disponibilidad y forma de pago por WhatsApp." },
            { icon: Truck, title: "3. Recibe o recoge", text: `Enviamos a domicilio en ${store.city} o recoges en la tienda.` },
          ].map((step) => (
            <div key={step.title}>
              <step.icon className="size-5 text-[var(--brand)]" aria-hidden />
              <p className="mt-3 font-medium">{step.title}</p>
              <p className="mt-1 text-sm text-neutral-600">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6" aria-labelledby="new">
        <h2 id="new" className="font-display text-2xl font-semibold">Recién llegados</h2>
        <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {newest.map((p) => <ProductCard key={p.id} product={p} variants={variants.filter((v) => v.productId === p.id)} availability={availability} slug={slug} badge={isNew(p, DEMO_NOW) ? "Nuevo" : undefined} />)}
        </div>
      </section>
    </>
  )
}
