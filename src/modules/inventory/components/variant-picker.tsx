"use client"

import { useMemo, useState } from "react"
import { ChevronsUpDown, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { GarmentArt } from "@/components/shared/garment-art"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { matches } from "@/lib/search"
import { variantLabel, productPhoto } from "@/modules/products/domain/variants"
import { cn } from "@/lib/utils"

interface VariantPickerProps {
  onSelect: (variantId: string) => void
  excludeIds?: string[]
  label?: string
  className?: string
}

/** Searchable variant selector (by product name, SKU or barcode). */
export function VariantPicker({ onSelect, excludeIds = [], label = "Agregar producto", className }: VariantPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const variants = useCollection("variants")
  const { productById } = useLookups()

  const results = useMemo(
    () =>
      variants
        .filter((v) => !excludeIds.includes(v.id))
        .filter((v) => {
          const p = productById.get(v.productId)
          return p && matches(query, p.name, v.sku, v.barcode, v.color, v.size)
        })
        .slice(0, 40),
    [variants, excludeIds, productById, query],
  )

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQuery("") }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={cn("justify-between font-normal text-muted-foreground", className)}>
          <span className="flex items-center gap-2"><Search className="size-4" aria-hidden />{label}</span>
          <ChevronsUpDown className="size-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(92vw,420px)] p-0">
        <div className="border-b p-2">
          <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre, SKU, código de barras, color o talla" aria-label="Buscar variante" />
        </div>
        <ul className="max-h-72 overflow-y-auto p-1" role="listbox" aria-label="Variantes">
          {results.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted-foreground">Sin coincidencias</li> : null}
          {results.map((v) => {
            const p = productById.get(v.productId)!
            return (
              <li key={v.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onClick={() => { onSelect(v.id); setOpen(false); setQuery("") }}
                  className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                >
                  <GarmentArt glyph={p.glyph} tone={v.colorHex} src={productPhoto(p)} className="size-8 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{variantLabel(v)} · <span className="font-mono">{v.sku}</span></span>
                  </span>
                  <span className={cn("tabular text-xs", v.stock === 0 ? "text-danger" : "text-muted-foreground")}>{v.stock} u.</span>
                </button>
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
