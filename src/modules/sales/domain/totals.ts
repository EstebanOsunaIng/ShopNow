import type { SaleItem } from "@/types/domain"

export interface LineInput {
  unitPrice: number
  quantity: number
  discount?: number
}

export interface Totals {
  subtotal: number
  discount: number
  total: number
}

/** Single source of truth for sale/order arithmetic. */
export function computeTotals(lines: LineInput[], extra = 0): Totals {
  const subtotal = lines.reduce((acc, line) => acc + line.unitPrice * line.quantity, 0)
  const discount = lines.reduce((acc, line) => acc + (line.discount ?? 0), 0)
  return { subtotal, discount, total: subtotal - discount + extra }
}

/** Gross profit = revenue (net of discounts) − cost of goods sold. Not cash flow. */
export function grossProfitOf(items: SaleItem[]): number {
  return items.reduce((acc, item) => acc + (item.unitPrice * item.quantity - item.discount) - item.unitCost * item.quantity, 0)
}

export function unitsOf(items: { quantity: number }[]): number {
  return items.reduce((acc, item) => acc + item.quantity, 0)
}

/** Rounds to the nearest 100 COP, matching how stores price in Colombia. */
export function roundCop(value: number): number {
  return Math.round(value / 100) * 100
}

/**
 * Distributes an order-level percentage discount across lines.
 * The UI collects the percentage; the rule (rounding and caps) lives here.
 */
export function applyPercentDiscount<T extends LineInput>(lines: T[], percent: number): (T & { discount: number })[] {
  const pct = Math.min(Math.max(percent, 0), MAX_DISCOUNT_PERCENT) / 100
  return lines.map((line) => ({ ...line, discount: roundCop(line.unitPrice * line.quantity * pct) }))
}

/** Demo policy: sellers can discount up to 10 %, owners/admins up to 30 %. */
export const MAX_DISCOUNT_PERCENT = 30
export const SELLER_DISCOUNT_LIMIT = 10
