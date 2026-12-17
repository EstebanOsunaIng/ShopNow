import Link from "next/link"
import { GarmentArt } from "@/components/shared/garment-art"
import { formatMoney } from "@/lib/format"
import type { Product, Variant } from "@/types/domain"

export function ProductCard({ product, variants, availability, slug, badge }: { product: Product; variants: Variant[]; availability: Map<string, number>; slug: string; badge?: string }) {
  const colors = [...new Map(variants.map((v) => [v.color, v.colorHex])).entries()]
  const soldOut = variants.every((v) => (availability.get(v.id) ?? 0) <= 0)
  return (
    <Link href={`/shop/${slug}/product/${product.id}`} className="group block focus-visible:outline-none">
      <div className="relative overflow-hidden rounded-md">
        <GarmentArt glyph={product.glyph} tone={product.images[0].tone} label={product.name} className="aspect-[4/5] w-full rounded-md transition-transform duration-500 group-hover:scale-[1.03] group-focus-visible:ring-2 group-focus-visible:ring-[var(--brand)]" />
        {soldOut ? <span className="absolute top-2 left-2 rounded-sm bg-white/90 px-2 py-0.5 text-[11px] font-medium">Agotado</span> : badge ? <span className="absolute top-2 left-2 rounded-sm bg-[var(--brand)] px-2 py-0.5 text-[11px] font-medium text-white">{badge}</span> : null}
      </div>
      <div className="mt-3 space-y-1">
        <p className="text-sm leading-snug font-medium group-hover:underline">{product.name}</p>
        <p className="tabular text-sm text-neutral-700">{formatMoney(product.price)}</p>
        <div className="flex gap-1.5 pt-0.5" aria-label={`${colors.length} colores`}>
          {colors.map(([name, hex]) => <span key={name} title={name} className="size-3 rounded-full ring-1 ring-black/15" style={{ backgroundColor: hex }} />)}
        </div>
      </div>
    </Link>
  )
}
