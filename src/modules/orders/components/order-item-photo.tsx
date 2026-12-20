"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import type { OrderItem, Product, Variant } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { GarmentArt } from "@/components/shared/garment-art"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

interface OrderItemPhotoProps {
  item: OrderItem
  product?: Product
  variant?: Variant
}

/** Order line thumbnail; clicking it opens a larger preview of the garment. */
export function OrderItemPhoto({ item, product, variant }: OrderItemPhotoProps) {
  const photos = product?.images.filter((img) => img.url) ?? []
  // Without real photos, fall back to the placeholder tinted with the ordered colour.
  const placeholder = product?.images.find((img) => img.label === variant?.color) ?? product?.images[0]
  const gallery = photos.length > 0 ? photos : placeholder ? [placeholder] : []
  const [active, setActive] = useState(0)
  const shown = gallery[Math.min(active, gallery.length - 1)]
  const glyph = product?.glyph ?? "shirt"
  const tone = variant?.colorHex ?? shown?.tone ?? "#d8cfc4"

  return (
    <Dialog onOpenChange={(open) => { if (open) setActive(0) }}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Ver foto de ${item.productName}`}
          className="block rounded-md ring-offset-background transition hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <GarmentArt glyph={glyph} tone={shown?.url ? shown.tone : tone} src={gallery[0]?.url} label={item.productName} className="size-12" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-6">{item.productName}</DialogTitle>
          <DialogDescription>{item.variantLabel} · {item.quantity} {item.quantity === 1 ? "unidad" : "unidades"} · {formatMoney(item.unitPrice)} c/u</DialogDescription>
        </DialogHeader>
        <GarmentArt glyph={glyph} tone={shown?.url ? shown.tone : tone} src={shown?.url} label={item.productName} className="aspect-[4/5] w-full rounded-lg" />
        {gallery.length > 1 ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {gallery.map((img, index) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Foto ${index + 1}`}
                aria-current={index === active}
                className={cn("shrink-0 rounded-md border-2 transition", index === active ? "border-highlight" : "border-transparent opacity-70 hover:opacity-100")}
              >
                <GarmentArt glyph={glyph} tone={img.tone} src={img.url} label={item.productName} className="size-14" />
              </button>
            ))}
          </div>
        ) : null}
        {product ? (
          <Button variant="outline" asChild>
            <Link href={`/products/${product.id}`}>Ver ficha de la prenda <ArrowRight /></Link>
          </Button>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
