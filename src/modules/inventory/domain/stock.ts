import type { InventoryMovement, MovementType, Order, OrderStatus, Variant } from "@/types/domain"
import { DomainError } from "@/lib/errors"

export type StockLevel = "ok" | "low" | "out"

export function stockLevel(variant: Pick<Variant, "stock" | "minStock">): StockLevel {
  if (variant.stock <= 0) return "out"
  if (variant.stock <= variant.minStock) return "low"
  return "ok"
}

export const STOCK_LEVEL_LABEL: Record<StockLevel, string> = {
  ok: "Disponible",
  low: "Stock bajo",
  out: "Agotado",
}

/** Orders in these states hold a (temporary or committed) reservation. */
export const RESERVING_STATUSES: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "shipped"]

export function reservedByVariant(orders: Order[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const order of orders) {
    if (!RESERVING_STATUSES.includes(order.status)) continue
    for (const item of order.items) {
      map.set(item.variantId, (map.get(item.variantId) ?? 0) + item.quantity)
    }
  }
  return map
}

/** Units that can still be sold: physical stock minus active reservations. */
export function availableStock(variant: Variant, reserved: Map<string, number>, excludeOrderQty = 0): number {
  return Math.max(variant.stock - (reserved.get(variant.id) ?? 0) + excludeOrderQty, 0)
}

export function productStock(productId: string, variants: Variant[]): number {
  return variants.filter((v) => v.productId === productId).reduce((acc, v) => acc + v.stock, 0)
}

export function productStockLevel(productId: string, variants: Variant[]): StockLevel {
  const list = variants.filter((v) => v.productId === productId)
  if (list.every((v) => v.stock <= 0)) return "out"
  if (list.some((v) => stockLevel(v) !== "ok")) return "low"
  return "ok"
}

export interface MovementInput {
  variantId: string
  type: MovementType
  /** Signed quantity */
  quantity: number
  reason: string
  note: string
  userId: string
  date: string
  id: string
  reference?: InventoryMovement["reference"]
}

/**
 * Applies a set of movements atomically. Every stock change goes through a
 * movement (traceability) and no variant can end with negative stock.
 */
export function applyMovements(
  variants: Variant[],
  inputs: MovementInput[],
): { variants: Variant[]; movements: InventoryMovement[] } {
  const next = new Map(variants.map((v) => [v.id, { ...v }]))
  const created: InventoryMovement[] = []
  for (const input of inputs) {
    if (!Number.isInteger(input.quantity) || input.quantity === 0) {
      throw new DomainError("La cantidad debe ser un número entero distinto de cero.")
    }
    const variant = next.get(input.variantId)
    if (!variant) throw new DomainError("La variante seleccionada no existe.")
    const balance = variant.stock + input.quantity
    if (balance < 0) {
      throw new DomainError(`Stock insuficiente para ${variant.sku}: hay ${variant.stock} u. disponibles.`)
    }
    variant.stock = balance
    created.push({
      id: input.id,
      storeId: variant.storeId,
      variantId: variant.id,
      productId: variant.productId,
      type: input.type,
      quantity: input.quantity,
      balanceAfter: balance,
      reason: input.reason,
      note: input.note,
      userId: input.userId,
      date: input.date,
      reference: input.reference,
    })
  }
  return { variants: variants.map((v) => next.get(v.id) ?? v), movements: created }
}
