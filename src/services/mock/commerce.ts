/**
 * Mock implementations of commercial operations.
 *
 * Each function receives the current dataset and returns the collections it
 * changes. They are pure, so they can be unit-tested and later replaced by
 * Supabase RPCs (where the same rules must be enforced server-side).
 */
import type {
  ActivityEvent,
  CashMovement,
  Customer,
  MovementType,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Purchase,
  ReturnCondition,
  Sale,
  SaleReturn,
  Variant,
} from "@/types/domain"
import type { DemoDatabase } from "@/services/demo-database"
import { ORDER_STATUS, ORDER_TRANSITIONS } from "@/config/labels"
import { demoId, nowIso } from "@/lib/demo-clock"
import { DomainError } from "@/lib/errors"
import { formatMoney } from "@/lib/format"
import { applyMovements, availableStock, reservedByVariant, type MovementInput } from "@/modules/inventory/domain/stock"
import { applyPercentDiscount, computeTotals, SELLER_DISCOUNT_LIMIT } from "@/modules/sales/domain/totals"
import { variantLabel } from "@/modules/products/domain/variants"

export type Patch = Partial<DemoDatabase>
export interface MutationResult<T> {
  patch: Patch
  result: T
}

function activity(db: DemoDatabase, event: Omit<ActivityEvent, "id" | "storeId" | "date"> & { storeId?: string }): ActivityEvent[] {
  return [{ id: demoId("act"), storeId: event.storeId ?? db.stores[0].id, date: nowIso(), ...event }, ...db.activity]
}

function nextNumber(prefix: string, existing: string[]): string {
  const max = existing.reduce((acc, value) => Math.max(acc, Number(value.replace(/\D/g, "")) || 0), 0)
  return `${prefix}-${String(max + 1).padStart(4, "0")}`
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export interface ManualMovementInput {
  type: Extract<MovementType, "entry" | "exit" | "adjustment" | "damage">
  lines: { variantId: string; quantity: number }[]
  reason: string
  note: string
  userId: string
}

export function registerManualMovement(db: DemoDatabase, input: ManualMovementInput): MutationResult<number> {
  if (input.lines.length === 0) throw new DomainError("Agrega al menos una variante.")
  const date = nowIso()
  const refId = demoId("manual")
  const inputs: MovementInput[] = input.lines.map((line) => ({
    id: demoId("mov"),
    variantId: line.variantId,
    type: input.type,
    // entries are positive; exits and damages negative; adjustments keep their sign
    quantity: input.type === "entry" ? Math.abs(line.quantity) : input.type === "adjustment" ? line.quantity : -Math.abs(line.quantity),
    reason: input.reason,
    note: input.note,
    userId: input.userId,
    date,
    reference: { kind: "manual", id: refId, label: "Manual" },
  }))
  const { variants, movements } = applyMovements(db.variants, inputs)
  const units = movements.reduce((acc, m) => acc + m.quantity, 0)
  return {
    patch: {
      variants,
      movements: [...movements.reverse(), ...db.movements],
      activity: activity(db, {
        kind: "inventory",
        title: `Movimiento de inventario registrado`,
        detail: `${input.reason} · ${units > 0 ? "+" : ""}${units} u.`,
        userId: input.userId,
        href: "/inventory/movements",
      }),
    },
    result: movements.length,
  }
}

/* ------------------------------------------------------------------ */
/* Sales (POS)                                                         */
/* ------------------------------------------------------------------ */

export interface CreateSaleInput {
  lines: { variantId: string; quantity: number }[]
  customerId: string | null
  paymentMethod: PaymentMethod
  discountPercent: number
  sellerId: string
  cashReceived?: number
}

export function createSale(db: DemoDatabase, input: CreateSaleInput): MutationResult<Sale> {
  if (input.lines.length === 0) throw new DomainError("El carrito está vacío.")
  const seller = db.users.find((u) => u.id === input.sellerId)
  if (input.discountPercent > SELLER_DISCOUNT_LIMIT && seller?.role === "SELLER") {
    throw new DomainError(`Un vendedor puede aplicar hasta ${SELLER_DISCOUNT_LIMIT} % de descuento sin autorización.`)
  }
  const reserved = reservedByVariant(db.orders)
  const baseLines = input.lines.map((line) => {
    const variant = db.variants.find((v) => v.id === line.variantId)
    if (!variant) throw new DomainError("Una de las variantes ya no existe.")
    const product = db.products.find((p) => p.id === variant.productId)!
    if (line.quantity > availableStock(variant, reserved)) {
      throw new DomainError(`Sin existencias suficientes de ${product.name} (${variantLabel(variant)}).`)
    }
    return {
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      variantLabel: variantLabel(variant),
      sku: variant.sku,
      unitPrice: product.price,
      unitCost: product.cost,
      quantity: line.quantity,
    }
  })
  const items = applyPercentDiscount(baseLines, input.discountPercent)
  const totals = computeTotals(items)
  if (input.paymentMethod === "cash" && input.cashReceived !== undefined && input.cashReceived < totals.total) {
    throw new DomainError("El efectivo recibido es menor que el total.")
  }
  const date = nowIso()
  const sale: Sale = {
    id: demoId("sal"),
    storeId: db.stores[0].id,
    number: `V-${1000 + db.sales.length + 1}`,
    date,
    customerId: input.customerId,
    sellerId: input.sellerId,
    channel: "pos",
    items,
    ...totals,
    paymentMethod: input.paymentMethod,
    status: "completed",
    discountAuthorizedBy: input.discountPercent > 0 ? input.sellerId : undefined,
  }
  // Atomic: stock is only discounted if every line can be fulfilled
  const { variants, movements } = applyMovements(
    db.variants,
    items.map((item) => ({
      id: demoId("mov"),
      variantId: item.variantId,
      type: "sale" as const,
      quantity: -item.quantity,
      reason: "Venta en punto de venta",
      note: "",
      userId: input.sellerId,
      date,
      reference: { kind: "sale" as const, id: sale.id, label: sale.number },
    })),
  )
  const openSession = db.cashSessions.find((s) => s.status === "open")
  const cashSessions = openSession
    ? db.cashSessions.map((s) =>
        s.id === openSession.id
          ? { ...s, movements: [...s.movements, { id: demoId("cm"), type: "sale" as const, amount: sale.total, concept: `Venta ${sale.number}`, date, userId: input.sellerId, paymentMethod: input.paymentMethod }] }
          : s,
      )
    : db.cashSessions
  return {
    patch: {
      sales: [...db.sales, sale],
      variants,
      movements: [...movements.reverse(), ...db.movements],
      cashSessions,
      activity: activity(db, { kind: "sale", title: `Venta ${sale.number} registrada`, detail: `${items.length} líneas · ${formatMoney(sale.total)}`, userId: input.sellerId, href: `/sales/${sale.id}` }),
    },
    result: sale,
  }
}

export function voidSale(db: DemoDatabase, saleId: string, reason: string, userId: string): MutationResult<Sale> {
  const sale = db.sales.find((s) => s.id === saleId)
  if (!sale) throw new DomainError("La venta no existe.")
  if (sale.status !== "completed") throw new DomainError("Solo se pueden anular ventas completadas sin devoluciones.")
  const date = nowIso()
  const { variants, movements } = applyMovements(
    db.variants,
    sale.items.map((item) => ({
      id: demoId("mov"),
      variantId: item.variantId,
      type: "return" as const,
      quantity: item.quantity,
      reason: "Anulación de venta",
      note: reason,
      userId,
      date,
      reference: { kind: "sale" as const, id: sale.id, label: sale.number },
    })),
  )
  const updated: Sale = { ...sale, status: "voided" }
  return {
    patch: {
      sales: db.sales.map((s) => (s.id === saleId ? updated : s)),
      variants,
      movements: [...movements.reverse(), ...db.movements],
      activity: activity(db, { kind: "sale", title: `Venta ${sale.number} anulada`, detail: reason, userId, href: `/sales/${sale.id}` }),
    },
    result: updated,
  }
}

export interface CreateReturnInput {
  saleId: string
  items: { variantId: string; quantity: number; condition: ReturnCondition }[]
  reason: string
  refundMethod: PaymentMethod
  userId: string
}

export function returnedQuantities(db: Pick<DemoDatabase, "returns">, saleId: string): Map<string, number> {
  const map = new Map<string, number>()
  for (const ret of db.returns.filter((r) => r.saleId === saleId)) {
    for (const item of ret.items) map.set(item.variantId, (map.get(item.variantId) ?? 0) + item.quantity)
  }
  return map
}

export function createReturn(db: DemoDatabase, input: CreateReturnInput): MutationResult<SaleReturn> {
  const sale = db.sales.find((s) => s.id === input.saleId)
  if (!sale) throw new DomainError("La venta no existe.")
  if (sale.status === "voided" || sale.status === "returned") throw new DomainError("Esta venta ya no admite devoluciones.")
  const lines = input.items.filter((i) => i.quantity > 0)
  if (lines.length === 0) throw new DomainError("Selecciona al menos una prenda para devolver.")
  if (!input.reason.trim()) throw new DomainError("Indica el motivo de la devolución.")
  const already = returnedQuantities(db, sale.id)
  const items = lines.map((line) => {
    const saleItem = sale.items.find((i) => i.variantId === line.variantId)
    if (!saleItem) throw new DomainError("La prenda no pertenece a la venta.")
    const max = saleItem.quantity - (already.get(line.variantId) ?? 0)
    if (line.quantity > max) throw new DomainError(`Solo puedes devolver ${max} u. de ${saleItem.productName}.`)
    const unitNet = saleItem.unitPrice - Math.round(saleItem.discount / saleItem.quantity)
    return { variantId: line.variantId, productName: saleItem.productName, variantLabel: saleItem.variantLabel, quantity: line.quantity, unitPrice: unitNet, condition: line.condition }
  })
  const date = nowIso()
  const ret: SaleReturn = {
    id: demoId("ret"),
    storeId: sale.storeId,
    number: nextNumber("D", db.returns.map((r) => r.number)),
    saleId: sale.id,
    date,
    userId: input.userId,
    items,
    reason: input.reason,
    amount: items.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0),
    refundMethod: input.refundMethod,
  }
  const reference = { kind: "return" as const, id: ret.id, label: ret.number }
  const movementInputs: MovementInput[] = items.flatMap((item) => {
    const back: MovementInput = { id: demoId("mov"), variantId: item.variantId, type: "return", quantity: item.quantity, reason: "Devolución de cliente", note: input.reason, userId: input.userId, date, reference }
    if (item.condition === "resellable") return [back]
    return [back, { ...back, id: demoId("mov"), type: "damage" as const, quantity: -item.quantity, reason: "Prenda devuelta en mal estado", note: "Se retira del inventario vendible" }]
  })
  const { variants, movements } = applyMovements(db.variants, movementInputs)
  const totalSold = sale.items.reduce((acc, i) => acc + i.quantity, 0)
  const totalReturned = [...already.values()].reduce((a, b) => a + b, 0) + items.reduce((a, i) => a + i.quantity, 0)
  const status: Sale["status"] = totalReturned >= totalSold ? "returned" : "partially_returned"
  const openSession = db.cashSessions.find((s) => s.status === "open")
  const refund: CashMovement = { id: demoId("cm"), type: "refund", amount: ret.amount, concept: `Devolución ${ret.number}`, date, userId: input.userId, paymentMethod: input.refundMethod }
  return {
    patch: {
      returns: [ret, ...db.returns],
      sales: db.sales.map((s) => (s.id === sale.id ? { ...s, status } : s)),
      variants,
      movements: [...movements.reverse(), ...db.movements],
      cashSessions: openSession ? db.cashSessions.map((s) => (s.id === openSession.id ? { ...s, movements: [...s.movements, refund] } : s)) : db.cashSessions,
      activity: activity(db, { kind: "sale", title: `Devolución ${ret.number} registrada`, detail: `Venta ${sale.number} · ${formatMoney(ret.amount)}`, userId: input.userId, href: `/sales/returns` }),
    },
    result: ret,
  }
}

/* ------------------------------------------------------------------ */
/* Cash register                                                       */
/* ------------------------------------------------------------------ */

export function openCashSession(db: DemoDatabase, amount: number, userId: string): MutationResult<string> {
  if (db.cashSessions.some((s) => s.status === "open")) throw new DomainError("Ya hay una caja abierta.")
  if (amount < 0) throw new DomainError("La base no puede ser negativa.")
  const date = nowIso()
  const id = demoId("cs")
  return {
    patch: {
      cashSessions: [
        { id, storeId: db.stores[0].id, register: "Caja principal", openedAt: date, closedAt: null, openedBy: userId, openingAmount: amount, status: "open", movements: [{ id: demoId("cm"), type: "opening", amount, concept: "Base de apertura", date, userId, paymentMethod: "cash" }] },
        ...db.cashSessions,
      ],
      activity: activity(db, { kind: "cash", title: "Caja principal abierta", detail: `Base de apertura de ${formatMoney(amount)}`, userId, href: "/cash-register" }),
    },
    result: id,
  }
}

export function addCashMovement(db: DemoDatabase, input: { type: "income" | "expense"; amount: number; concept: string; userId: string }): MutationResult<null> {
  const session = db.cashSessions.find((s) => s.status === "open")
  if (!session) throw new DomainError("Abre la caja antes de registrar movimientos.")
  if (input.amount <= 0) throw new DomainError("El valor debe ser mayor que cero.")
  const movement: CashMovement = { id: demoId("cm"), type: input.type, amount: input.amount, concept: input.concept, date: nowIso(), userId: input.userId, paymentMethod: "cash" }
  return {
    patch: { cashSessions: db.cashSessions.map((s) => (s.id === session.id ? { ...s, movements: [...s.movements, movement] } : s)) },
    result: null,
  }
}

export function closeCashSession(db: DemoDatabase, counted: number, userId: string): MutationResult<null> {
  const session = db.cashSessions.find((s) => s.status === "open")
  if (!session) throw new DomainError("No hay una caja abierta.")
  if (counted < 0) throw new DomainError("El efectivo contado no puede ser negativo.")
  return {
    patch: {
      cashSessions: db.cashSessions.map((s) => (s.id === session.id ? { ...s, status: "closed", closedAt: nowIso(), closedBy: userId, countedAmount: counted } : s)),
      activity: activity(db, { kind: "cash", title: "Caja principal cerrada", detail: `Efectivo contado ${formatMoney(counted)}`, userId, href: "/cash-register" }),
    },
    result: null,
  }
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export function transitionOrder(db: DemoDatabase, orderId: string, to: OrderStatus, note: string, userId: string): MutationResult<Order> {
  const order = db.orders.find((o) => o.id === orderId)
  if (!order) throw new DomainError("El pedido no existe.")
  if (!ORDER_TRANSITIONS[order.status].includes(to)) {
    throw new DomainError(`No se puede pasar de "${ORDER_STATUS[order.status].label}" a "${ORDER_STATUS[to].label}".`)
  }
  if (to === "confirmed") {
    // Confirming commits stock: check physical stock minus other reservations
    const reserved = reservedByVariant(db.orders.filter((o) => o.id !== order.id))
    for (const item of order.items) {
      const variant = db.variants.find((v) => v.id === item.variantId)
      if (!variant || availableStock(variant, reserved) < item.quantity) {
        throw new DomainError(`No hay existencias suficientes de ${item.productName} (${item.variantLabel}) para confirmar.`)
      }
    }
  }
  const date = nowIso()
  const updated: Order = { ...order, status: to, history: [...order.history, { status: to, date, note, userId }] }
  let patch: Patch = { orders: db.orders.map((o) => (o.id === orderId ? updated : o)) }

  // Commercial policy for the demo: the sale and definitive stock movement are recorded on delivery.
  if (to === "delivered") {
    const items = order.items.map((item) => {
      const product = db.products.find((p) => p.id === item.productId)
      const variant = db.variants.find((v) => v.id === item.variantId)
      return { ...item, sku: variant?.sku ?? "", unitCost: product?.cost ?? 0, discount: 0 }
    })
    const totals = computeTotals(items)
    const sale: Sale = {
      id: demoId("sal"),
      storeId: order.storeId,
      number: `V-${1000 + db.sales.length + 1}`,
      date,
      customerId: order.customerId,
      sellerId: userId,
      channel: "online",
      items,
      ...totals,
      paymentMethod: order.paymentMethod,
      status: "completed",
      orderId: order.id,
    }
    const { variants, movements } = applyMovements(
      db.variants,
      items.map((item) => ({ id: demoId("mov"), variantId: item.variantId, type: "sale" as const, quantity: -item.quantity, reason: "Venta de pedido en línea", note: "", userId, date, reference: { kind: "order" as const, id: order.id, label: order.number } })),
    )
    patch = { ...patch, sales: [...db.sales, sale], variants, movements: [...movements.reverse(), ...db.movements] }
  }
  patch.activity = activity(db, { kind: "order", title: `Pedido ${order.number}: ${ORDER_STATUS[to].label.toLowerCase()}`, detail: note || "Cambio de estado", userId, href: `/orders/${order.id}` })
  return { patch, result: updated }
}

export interface PlaceOrderInput {
  storeId: string
  customer: { name: string; email: string; phone: string; city: string }
  lines: { variantId: string; quantity: number }[]
  deliveryMethod: "pickup" | "delivery"
  address: string
  paymentMethod: PaymentMethod
  notes: string
}

export const SHIPPING_FEE = 12000

export function placeOrder(db: DemoDatabase, input: PlaceOrderInput): MutationResult<Order> {
  if (input.lines.length === 0) throw new DomainError("Tu carrito está vacío.")
  const reserved = reservedByVariant(db.orders)
  const items = input.lines.map((line) => {
    const variant = db.variants.find((v) => v.id === line.variantId)
    const product = variant && db.products.find((p) => p.id === variant.productId)
    if (!variant || !product || product.status !== "active") throw new DomainError("Uno de los productos ya no está disponible.")
    if (line.quantity > availableStock(variant, reserved)) {
      throw new DomainError(`Solo quedan ${availableStock(variant, reserved)} u. de ${product.name} (${variantLabel(variant)}).`)
    }
    return { variantId: variant.id, productId: product.id, productName: product.name, variantLabel: variantLabel(variant), unitPrice: product.price, quantity: line.quantity }
  })
  const date = nowIso()
  const email = input.customer.email.trim().toLowerCase()
  let customer: Customer | undefined = db.customers.find((c) => c.email.toLowerCase() === email && c.storeId === input.storeId)
  let customers = db.customers
  if (!customer) {
    customer = { id: demoId("cus"), storeId: input.storeId, name: input.customer.name, email, phone: input.customer.phone, city: input.customer.city, document: "", createdAt: date, tags: ["Nueva", "Online"], notes: "" }
    customers = [...db.customers, customer]
  }
  const shipping = input.deliveryMethod === "delivery" ? SHIPPING_FEE : 0
  const totals = computeTotals(items, shipping)
  const order: Order = {
    id: demoId("ord"),
    storeId: input.storeId,
    number: `P-${2040 + db.orders.length}`,
    customerId: customer.id,
    date,
    items,
    subtotal: totals.subtotal,
    shipping,
    total: totals.total,
    status: "pending",
    deliveryMethod: input.deliveryMethod,
    address: input.deliveryMethod === "delivery" ? input.address : "Recoge en tienda",
    paymentMethod: input.paymentMethod,
    notes: input.notes,
    history: [{ status: "pending", date, note: "Pedido recibido desde la tienda virtual" }],
  }
  return {
    patch: {
      orders: [order, ...db.orders],
      customers,
      activity: activity(db, { kind: "order", title: `Nuevo pedido ${order.number}`, detail: `Pedido desde la tienda virtual · ${formatMoney(order.total)}`, userId: null, href: `/orders/${order.id}` }),
    },
    result: order,
  }
}

/* ------------------------------------------------------------------ */
/* Purchases                                                           */
/* ------------------------------------------------------------------ */

export function receivePurchase(db: DemoDatabase, purchaseId: string, quantities: Record<string, number>, note: string, userId: string): MutationResult<Purchase> {
  const purchase = db.purchases.find((p) => p.id === purchaseId)
  if (!purchase) throw new DomainError("La orden de compra no existe.")
  if (purchase.status !== "ordered" && purchase.status !== "partial") throw new DomainError("Solo se reciben órdenes enviadas al proveedor.")
  const lines = purchase.items
    .map((item) => ({ item, qty: Math.floor(quantities[item.variantId] ?? 0) }))
    .filter((l) => l.qty > 0)
  if (lines.length === 0) throw new DomainError("Ingresa al menos una cantidad recibida.")
  for (const { item, qty } of lines) {
    if (qty > item.quantity - item.received) throw new DomainError(`No puedes recibir más de lo pendiente para ${item.productName}.`)
  }
  const date = nowIso()
  const { variants, movements } = applyMovements(
    db.variants,
    lines.map(({ item, qty }) => ({ id: demoId("mov"), variantId: item.variantId, type: "purchase" as const, quantity: qty, reason: "Recepción de compra", note, userId, date, reference: { kind: "purchase" as const, id: purchase.id, label: purchase.number } })),
  )
  const items = purchase.items.map((item) => {
    const line = lines.find((l) => l.item.variantId === item.variantId)
    return line ? { ...item, received: item.received + line.qty } : item
  })
  const complete = items.every((i) => i.received >= i.quantity)
  const units = lines.reduce((acc, l) => acc + l.qty, 0)
  const updated: Purchase = { ...purchase, items, status: complete ? "received" : "partial", receipts: [...purchase.receipts, { date, userId, units, note }] }
  return {
    patch: {
      purchases: db.purchases.map((p) => (p.id === purchase.id ? updated : p)),
      variants,
      movements: [...movements.reverse(), ...db.movements],
      activity: activity(db, { kind: "purchase", title: `Recepción de ${purchase.number}`, detail: `${units} unidades ingresaron al inventario`, userId, href: `/purchases/${purchase.id}` }),
    },
    result: updated,
  }
}

export function setPurchaseStatus(db: DemoDatabase, purchaseId: string, status: "ordered" | "cancelled"): MutationResult<null> {
  const purchase = db.purchases.find((p) => p.id === purchaseId)
  if (!purchase) throw new DomainError("La orden de compra no existe.")
  if (status === "ordered" && purchase.status !== "draft") throw new DomainError("Solo los borradores se pueden enviar.")
  if (status === "cancelled" && purchase.items.some((i) => i.received > 0)) throw new DomainError("No se puede cancelar una orden con mercancía recibida.")
  return { patch: { purchases: db.purchases.map((p) => (p.id === purchaseId ? { ...p, status } : p)) }, result: null }
}

export interface CreatePurchaseInput {
  supplierId: string
  expectedAt: string
  notes: string
  lines: { variantId: string; quantity: number; unitCost: number }[]
  send: boolean
}

export function createPurchase(db: DemoDatabase, input: CreatePurchaseInput): MutationResult<Purchase> {
  if (input.lines.length === 0) throw new DomainError("Agrega al menos un producto.")
  const items = input.lines.map((line) => {
    const variant = db.variants.find((v) => v.id === line.variantId)
    const product = variant && db.products.find((p) => p.id === variant.productId)
    if (!variant || !product) throw new DomainError("Variante no encontrada.")
    if (line.quantity <= 0) throw new DomainError("Las cantidades deben ser mayores que cero.")
    return { variantId: variant.id, productId: product.id, productName: product.name, variantLabel: variantLabel(variant), quantity: line.quantity, received: 0, unitCost: line.unitCost }
  })
  const purchase: Purchase = {
    id: demoId("pur"),
    storeId: db.stores[0].id,
    number: nextNumber("OC", db.purchases.map((p) => p.number)),
    supplierId: input.supplierId,
    status: input.send ? "ordered" : "draft",
    createdAt: nowIso(),
    expectedAt: input.expectedAt,
    items,
    notes: input.notes,
    receipts: [],
  }
  return {
    patch: {
      purchases: [purchase, ...db.purchases],
      activity: activity(db, { kind: "purchase", title: `Orden de compra ${purchase.number} creada`, detail: `${items.length} referencias`, userId: "usr_admin", href: `/purchases/${purchase.id}` }),
    },
    result: purchase,
  }
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

export interface ProductInput {
  name: string
  description: string
  categoryId: string
  sku: string
  price: number
  cost: number
  status: Product["status"]
  featured: boolean
  variants: { id?: string; size: string; color: string; colorHex: string; sku: string; barcode: string; minStock: number; initialStock?: number }[]
}

export function saveProduct(db: DemoDatabase, input: ProductInput, productId: string | null, userId: string): MutationResult<Product> {
  const existing = productId ? db.products.find((p) => p.id === productId) : undefined
  if (productId && !existing) throw new DomainError("El producto no existe.")
  const duplicateSku = db.products.some((p) => p.sku.toLowerCase() === input.sku.toLowerCase() && p.id !== productId)
  if (duplicateSku) throw new DomainError("Ya existe un producto con ese SKU.")
  const variantSkus = new Set<string>()
  for (const v of input.variants) {
    const key = `${v.size}|${v.color}`.toLowerCase()
    if (variantSkus.has(key)) throw new DomainError(`La combinación ${v.color} / ${v.size} está repetida.`)
    variantSkus.add(key)
  }
  const date = nowIso()
  const id = existing?.id ?? demoId("prd")
  const storeId = db.stores[0].id
  const product: Product = {
    id,
    storeId,
    name: input.name,
    description: input.description,
    categoryId: input.categoryId,
    sku: input.sku,
    price: input.price,
    cost: input.cost,
    status: input.status,
    featured: input.featured,
    glyph: existing?.glyph ?? glyphForCategory(input.categoryId),
    images: existing?.images ?? [...new Map(input.variants.map((v) => [v.color, v.colorHex])).entries()].map(([color, hex], i) => ({ id: `${id}_img_${i}`, tone: hex, label: color })),
    createdAt: existing?.createdAt ?? date,
    updatedAt: date,
  }
  const kept: Variant[] = []
  const newOnes: Variant[] = []
  for (const v of input.variants) {
    const prev = v.id ? db.variants.find((x) => x.id === v.id) : undefined
    if (prev) kept.push({ ...prev, size: v.size, color: v.color, colorHex: v.colorHex, sku: v.sku, barcode: v.barcode, minStock: v.minStock })
    else newOnes.push({ id: demoId("var"), storeId, productId: id, size: v.size, color: v.color, colorHex: v.colorHex, sku: v.sku, barcode: v.barcode, stock: 0, minStock: v.minStock })
  }
  const removed = db.variants.filter((v) => v.productId === id && !kept.some((k) => k.id === v.id))
  if (removed.some((v) => v.stock > 0)) throw new DomainError("No puedes eliminar variantes con existencias. Ajusta el inventario primero.")
  let variants = [...db.variants.filter((v) => v.productId !== id), ...kept, ...newOnes]
  let movements = db.movements
  // Initial stock for new variants is recorded as an entry movement (traceability)
  const initial = input.variants
    .map((v, index) => ({ v, created: newOnes.find((n) => n.size === v.size && n.color === v.color), index }))
    .filter((x) => x.created && (x.v.initialStock ?? 0) > 0)
  if (initial.length > 0) {
    const applied = applyMovements(
      variants,
      initial.map(({ v, created }) => ({ id: demoId("mov"), variantId: created!.id, type: "entry" as const, quantity: v.initialStock ?? 0, reason: "Inventario inicial", note: "Registrado al crear el producto", userId, date, reference: { kind: "manual" as const, id, label: "Alta de producto" } })),
    )
    variants = applied.variants
    movements = [...applied.movements.reverse(), ...db.movements]
  }
  return {
    patch: {
      products: existing ? db.products.map((p) => (p.id === id ? product : p)) : [product, ...db.products],
      variants,
      movements,
      activity: activity(db, { kind: "product", title: existing ? `Producto actualizado` : `Producto creado`, detail: product.name, userId, href: `/products/${id}` }),
    },
    result: product,
  }
}

function glyphForCategory(categoryId: string): Product["glyph"] {
  const map: Record<string, Product["glyph"]> = { cat_blusas: "shirt", cat_vestidos: "dress", cat_pantalones: "pants", cat_chaquetas: "jacket", cat_accesorios: "bag" }
  return map[categoryId] ?? "shirt"
}

export function setProductStatus(db: DemoDatabase, productId: string, status: Product["status"]): MutationResult<null> {
  return { patch: { products: db.products.map((p) => (p.id === productId ? { ...p, status, updatedAt: nowIso() } : p)) }, result: null }
}
