import type { Product, Variant } from "@/types/domain"

export const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "6", "8", "10", "12", "14", "Única"]

export function variantLabel(variant: Pick<Variant, "size" | "color">): string {
  return variant.size === "Única" ? variant.color : `${variant.color} · ${variant.size}`
}

export function sortBySize<T extends Pick<Variant, "size">>(list: T[]): T[] {
  return [...list].sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size))
}

/** Margin over sale price (ratio). */
export function marginOf(price: number, cost: number): number {
  return price > 0 ? (price - cost) / price : 0
}

/** URL of the product's real photo, if it has one (otherwise the UI draws the illustration). */
export function productPhoto(product: Pick<Product, "images"> | undefined): string | undefined {
  return product?.images.find((image) => image.url)?.url
}
