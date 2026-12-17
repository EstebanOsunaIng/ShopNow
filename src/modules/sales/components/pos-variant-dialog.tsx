"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { GarmentArt } from "@/components/shared/garment-art"
import { formatMoney } from "@/lib/format"
import { sortBySize, productPhoto } from "@/modules/products/domain/variants"
import type { Product, Variant } from "@/types/domain"
import { cn } from "@/lib/utils"

interface Props {
  product: Product | null
  variants: Variant[]
  available: (variant: Variant) => number
  onClose: () => void
  onPick: (variantId: string) => void
}

/** Size/colour picker shown when a product has more than one variant. */
export function PosVariantDialog({ product, variants, available, onClose, onPick }: Props) {
  return (
    <Dialog open={Boolean(product)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        {product ? <Picker key={product.id} product={product} variants={variants} available={available} onPick={onPick} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Picker({ product, variants, available, onPick }: Omit<Props, "onClose" | "product"> & { product: Product }) {
  const colors = [...new Map(variants.map((v) => [v.color, v.colorHex])).entries()]
  const [color, setColor] = useState(colors[0]?.[0] ?? "")
  const sizes = sortBySize(variants.filter((v) => v.color === color))
  const hex = colors.find(([c]) => c === color)?.[1] ?? "#ddd"
  return (
    <>
      <DialogHeader>
        <DialogTitle>{product.name}</DialogTitle>
        <DialogDescription>{formatMoney(product.price)} · elige color y talla</DialogDescription>
      </DialogHeader>
      <div className="flex gap-4">
        <GarmentArt glyph={product.glyph} tone={hex} src={productPhoto(product)} className="size-24 shrink-0" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">Color: <span className="font-medium text-foreground">{color}</span></p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
              {colors.map(([name, c]) => (
                <button key={name} type="button" role="radio" aria-checked={color === name} aria-label={name} title={name} onClick={() => setColor(name)} className={cn("size-8 rounded-full ring-1 ring-black/10 ring-offset-2 transition", color === name && "ring-2 ring-primary")} style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">Talla</p>
            <div className="grid grid-cols-4 gap-2">
              {sizes.map((v) => {
                const qty = available(v)
                return (
                  <Button key={v.id} type="button" variant="outline" disabled={qty <= 0} onClick={() => onPick(v.id)} className="h-auto flex-col gap-0 py-1.5">
                    <span className="font-semibold">{v.size}</span>
                    <span className={cn("text-[10px] font-normal", qty <= 0 ? "text-danger" : "text-muted-foreground")}>{qty <= 0 ? "Agotado" : `${qty} disp.`}</span>
                  </Button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
