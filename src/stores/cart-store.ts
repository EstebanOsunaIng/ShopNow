import { create } from "zustand"

export interface CartLine {
  variantId: string
  quantity: number
}

/** Storefront shopping carts, one per store slug (shared by catalog, product page and cart). */
interface CartState {
  carts: Record<string, CartLine[]>
  /** Simulated storefront session: e-mail of the shopper per store */
  shoppers: Record<string, string | undefined>
  setShopper: (slug: string, email: string | undefined) => void
  add: (slug: string, variantId: string, quantity: number) => void
  setQuantity: (slug: string, variantId: string, quantity: number) => void
  remove: (slug: string, variantId: string) => void
  clear: (slug: string) => void
}

const EMPTY: CartLine[] = []

export const useCartStore = create<CartState>()((set) => ({
  carts: {},
  shoppers: {},
  setShopper: (slug, email) => set((state) => ({ shoppers: { ...state.shoppers, [slug]: email } })),
  add: (slug, variantId, quantity) =>
    set((state) => {
      const lines = state.carts[slug] ?? []
      const existing = lines.find((l) => l.variantId === variantId)
      const next = existing
        ? lines.map((l) => (l.variantId === variantId ? { ...l, quantity: l.quantity + quantity } : l))
        : [...lines, { variantId, quantity }]
      return { carts: { ...state.carts, [slug]: next } }
    }),
  setQuantity: (slug, variantId, quantity) =>
    set((state) => ({
      carts: {
        ...state.carts,
        [slug]: (state.carts[slug] ?? []).map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(1, quantity) } : l)),
      },
    })),
  remove: (slug, variantId) =>
    set((state) => ({ carts: { ...state.carts, [slug]: (state.carts[slug] ?? []).filter((l) => l.variantId !== variantId) } })),
  clear: (slug) => set((state) => ({ carts: { ...state.carts, [slug]: [] } })),
}))

export function useCart(slug: string): CartLine[] {
  return useCartStore((state) => state.carts[slug] ?? EMPTY)
}
