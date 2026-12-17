import type { Purchase } from "@/types/domain"

export function purchaseTotal(purchase: Pick<Purchase, "items">): number {
  return purchase.items.reduce((acc, item) => acc + item.quantity * item.unitCost, 0)
}

export function purchaseProgress(purchase: Pick<Purchase, "items">): { ordered: number; received: number; ratio: number } {
  const ordered = purchase.items.reduce((a, i) => a + i.quantity, 0)
  const received = purchase.items.reduce((a, i) => a + i.received, 0)
  return { ordered, received, ratio: ordered ? received / ordered : 0 }
}
