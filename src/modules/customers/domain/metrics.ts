import type { Customer, Order, Product, Sale } from "@/types/domain"

export interface CustomerMetrics {
  purchases: number
  totalSpent: number
  averageTicket: number
  lastPurchase: string | null
  firstPurchase: string | null
  /** Average days between purchases (null with fewer than 2 purchases) */
  frequencyDays: number | null
  orders: number
  favoriteCategoryId: string | null
  segment: "vip" | "frequent" | "occasional" | "new"
}

export const SEGMENT_LABEL: Record<CustomerMetrics["segment"], string> = {
  vip: "Alto valor",
  frequent: "Frecuente",
  occasional: "Ocasional",
  new: "Sin compras",
}

export function customerMetrics(customer: Customer, sales: Sale[], orders: Order[], products: Product[]): CustomerMetrics {
  const own = sales.filter((s) => s.customerId === customer.id && s.status !== "voided").sort((a, b) => a.date.localeCompare(b.date))
  const totalSpent = own.reduce((a, s) => a + s.total, 0)
  const categoryCount = new Map<string, number>()
  const productCategory = new Map(products.map((p) => [p.id, p.categoryId]))
  for (const s of own) for (const i of s.items) {
    const c = productCategory.get(i.productId)
    if (c) categoryCount.set(c, (categoryCount.get(c) ?? 0) + i.quantity)
  }
  const favorite = [...categoryCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  let frequencyDays: number | null = null
  if (own.length >= 2) {
    const span = new Date(own[own.length - 1].date).getTime() - new Date(own[0].date).getTime()
    frequencyDays = Math.round(span / 86_400_000 / (own.length - 1))
  }
  const segment = own.length === 0 ? "new" : totalSpent >= 1_200_000 ? "vip" : own.length >= 3 ? "frequent" : "occasional"
  return {
    purchases: own.length,
    totalSpent,
    averageTicket: own.length ? Math.round(totalSpent / own.length) : 0,
    lastPurchase: own[own.length - 1]?.date ?? null,
    firstPurchase: own[0]?.date ?? null,
    frequencyDays,
    orders: orders.filter((o) => o.customerId === customer.id).length,
    favoriteCategoryId: favorite,
    segment,
  }
}

/** Masks personal data for roles without permission to see it. */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@")
  return `${user.slice(0, 2)}•••@${domain}`
}

export function maskDocument(doc: string): string {
  return doc.replace(/\d(?=[\d.]{3})/g, "•")
}
