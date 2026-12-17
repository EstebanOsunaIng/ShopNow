import type { Order, Product, Variant } from "@/types/domain"
import { availableStock, reservedByVariant } from "@/modules/inventory/domain/stock"

export interface CatalogFilters {
  query: string
  categoryId: string | null
  sizes: string[]
  colors: string[]
  minPrice: number | null
  maxPrice: number | null
  sort: "featured" | "price-asc" | "price-desc" | "newest"
}

export const EMPTY_FILTERS: CatalogFilters = { query: "", categoryId: null, sizes: [], colors: [], minPrice: null, maxPrice: null, sort: "featured" }

/** Public catalog: only active products, filtered by variant attributes. */
export function filterCatalog(products: Product[], variants: Variant[], filters: CatalogFilters, normalize: (s: string) => string): Product[] {
  const q = normalize(filters.query)
  const list = products.filter((p) => {
    if (p.status !== "active") return false
    if (filters.categoryId && p.categoryId !== filters.categoryId) return false
    if (q && !normalize(`${p.name} ${p.description}`).includes(q)) return false
    if (filters.minPrice !== null && p.price < filters.minPrice) return false
    if (filters.maxPrice !== null && p.price > filters.maxPrice) return false
    const pv = variants.filter((v) => v.productId === p.id)
    if (filters.sizes.length && !pv.some((v) => filters.sizes.includes(v.size))) return false
    if (filters.colors.length && !pv.some((v) => filters.colors.includes(v.color))) return false
    return true
  })
  const sorted = [...list]
  if (filters.sort === "price-asc") sorted.sort((a, b) => a.price - b.price)
  else if (filters.sort === "price-desc") sorted.sort((a, b) => b.price - a.price)
  else if (filters.sort === "newest") sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  else sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name))
  return sorted
}

/** Availability shown to shoppers (not a reservation: confirmed by the store). */
export function publicAvailability(variants: Variant[], orders: Order[]): Map<string, number> {
  const reserved = reservedByVariant(orders)
  return new Map(variants.map((v) => [v.id, availableStock(v, reserved)]))
}

export function isNew(product: Product, now: string): boolean {
  return new Date(now).getTime() - new Date(product.createdAt).getTime() < 35 * 86_400_000
}
