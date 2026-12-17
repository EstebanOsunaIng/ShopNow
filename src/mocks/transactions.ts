import type {
  CashSession,
  InventoryMovement,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Purchase,
  Sale,
  SaleItem,
  SaleReturn,
} from "@/types/domain"
import { DEMO_NOW, daysAgo } from "@/lib/demo-clock"
import { createRandom } from "@/lib/random"
import { computeTotals, roundCop } from "@/modules/sales/domain/totals"
import { variantLabel } from "@/modules/products/domain/variants"
import { products, variants } from "./catalog"
import { customers } from "./people"
import { DEMO_STORE_ID } from "./ids"

const storeId = DEMO_STORE_ID
const rnd = createRandom(4242)

const productById = new Map(products.map((p) => [p.id, p]))
const variantById = new Map(variants.map((v) => [v.id, v]))

function saleLine(variantId: string, quantity: number, discount = 0): SaleItem {
  const variant = variantById.get(variantId)
  if (!variant) throw new Error(`Unknown variant ${variantId}`)
  const product = productById.get(variant.productId)!
  return {
    variantId,
    productId: product.id,
    productName: product.name,
    variantLabel: variantLabel(variant),
    sku: variant.sku,
    unitPrice: product.price,
    unitCost: product.cost,
    quantity,
    discount,
  }
}

function orderLine(variantId: string, quantity: number): OrderItem {
  const line = saleLine(variantId, quantity)
  return {
    variantId,
    productId: line.productId,
    productName: line.productName,
    variantLabel: line.variantLabel,
    unitPrice: line.unitPrice,
    quantity,
  }
}

/* ------------------------------------------------------------------ */
/* Sales: deterministic history for the last 60 days                   */
/* ------------------------------------------------------------------ */

const sellable = products.filter((p) => p.status === "active")
const weightedProducts = sellable.flatMap((p) => (p.featured ? [p, p, p] : [p]))
const PAYMENTS: PaymentMethod[] = ["cash", "cash", "cash", "card", "card", "card", "transfer", "nequi"]
const SELLERS = ["usr_seller", "usr_seller", "usr_seller", "usr_admin", "usr_admin", "usr_owner"]

function generateSales(): Sale[] {
  const result: Sale[] = []
  for (let day = 59; day >= 0; day -= 1) {
    const weekday = new Date(daysAgo(day)).getUTCDay()
    const weekend = weekday === 0 || weekday === 6
    const count = day === 0 ? 6 : rnd.int(weekend ? 2 : 1, weekend ? 5 : 3)
    const hours = Array.from({ length: count }, () => rnd.int(10, day === 0 ? 17 : 19)).sort((a, b) => a - b)

    for (const hour of hours) {
      const lineCount = rnd.chance(0.55) ? 1 : rnd.chance(0.7) ? 2 : 3
      const chosen = new Set<string>()
      while (chosen.size < lineCount) {
        const product = rnd.pick(weightedProducts)
        const options = variants.filter((v) => v.productId === product.id)
        chosen.add(rnd.pick(options).id)
      }
      const discounted = rnd.chance(0.15)
      const items = [...chosen].map((variantId) => {
        const quantity = rnd.chance(0.18) ? 2 : 1
        const line = saleLine(variantId, quantity)
        return discounted ? { ...line, discount: roundCop(line.unitPrice * quantity * 0.1) } : line
      })
      const totals = computeTotals(items)
      const index = result.length + 1
      result.push({
        id: `sal_${String(index).padStart(4, "0")}`,
        storeId,
        number: `V-${String(1000 + index)}`,
        date: daysAgo(day, hour, rnd.int(0, 59)),
        customerId: rnd.chance(0.55) ? rnd.pick(customers).id : null,
        sellerId: rnd.pick(SELLERS),
        channel: "pos",
        items,
        ...totals,
        paymentMethod: rnd.pick(PAYMENTS),
        status: "completed",
        discountAuthorizedBy: discounted ? "usr_owner" : undefined,
      })
    }
  }
  return result
}

export const sales: Sale[] = generateSales()

// Deliberate states to demo audit-friendly flows
const voided = [...sales].reverse().find((s) => s.date < daysAgo(12, 23))
if (voided) voided.status = "voided"
const partiallyReturned = [...sales].reverse().find((s) => s.date < daysAgo(4, 23) && s.items.length > 1)
if (partiallyReturned) partiallyReturned.status = "partially_returned"

export const returns: SaleReturn[] = partiallyReturned
  ? [
      {
        id: "ret_0001",
        storeId,
        number: "D-0001",
        saleId: partiallyReturned.id,
        date: daysAgo(3, 11, 20),
        userId: "usr_admin",
        items: [
          {
            variantId: partiallyReturned.items[0].variantId,
            productName: partiallyReturned.items[0].productName,
            variantLabel: partiallyReturned.items[0].variantLabel,
            quantity: 1,
            unitPrice: partiallyReturned.items[0].unitPrice,
            condition: "resellable",
          },
        ],
        reason: "Cambio de talla: la clienta prefirió otra referencia",
        amount: partiallyReturned.items[0].unitPrice - Math.round(partiallyReturned.items[0].discount / partiallyReturned.items[0].quantity),
        refundMethod: partiallyReturned.paymentMethod,
      },
    ]
  : []

/* ------------------------------------------------------------------ */
/* Online orders                                                       */
/* ------------------------------------------------------------------ */

interface OrderSeed {
  customerId: string
  day: number
  hour: number
  lines: [string, number][]
  status: OrderStatus
  delivery: "pickup" | "delivery"
  payment: PaymentMethod
  notes?: string
}

const ORDER_SEEDS: OrderSeed[] = [
  { customerId: "cus_12", day: 0, hour: 16, lines: [["var_05_TER_M", 1], ["var_19_TER_Única", 1]], status: "pending", delivery: "delivery", payment: "transfer", notes: "¿Pueden enviarlo antes del viernes?" },
  { customerId: "cus_10", day: 0, hour: 11, lines: [["var_09_IND_8", 1]], status: "pending", delivery: "pickup", payment: "cash" },
  { customerId: "cus_04", day: 1, hour: 19, lines: [["var_13_NEG_M", 1], ["var_04_BLA_M", 2]], status: "confirmed", delivery: "delivery", payment: "nequi" },
  { customerId: "cus_07", day: 2, hour: 9, lines: [["var_17_CAM_Única", 1]], status: "preparing", delivery: "delivery", payment: "transfer" },
  { customerId: "cus_01", day: 3, hour: 14, lines: [["var_01_BLA_S", 1], ["var_08_AZU_S", 1]], status: "ready", delivery: "pickup", payment: "card", notes: "Recoge el sábado en la tarde." },
  { customerId: "cus_09", day: 4, hour: 20, lines: [["var_11_AZU_10", 1]], status: "shipped", delivery: "delivery", payment: "transfer" },
  { customerId: "cus_02", day: 7, hour: 10, lines: [["var_06_OLI_M", 2], ["var_18_CAM_Única", 2]], status: "delivered", delivery: "delivery", payment: "transfer" },
  { customerId: "cus_06", day: 9, hour: 18, lines: [["var_15_CAM_L", 1]], status: "cancelled", delivery: "delivery", payment: "nequi", notes: "La clienta canceló por demora en el pago." },
]

const FLOW: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "shipped", "delivered"]
const SHIPPING_FEE = 12000

export const orders: Order[] = ORDER_SEEDS.map((seed, index) => {
  const items = seed.lines.map(([variantId, qty]) => orderLine(variantId, qty))
  const shipping = seed.delivery === "delivery" ? SHIPPING_FEE : 0
  const totals = computeTotals(items, shipping)
  const customer = customers.find((c) => c.id === seed.customerId)!
  const reached = seed.status === "cancelled" ? ["pending"] as OrderStatus[] : FLOW.slice(0, FLOW.indexOf(seed.status) + 1).filter((s) => !(seed.delivery === "pickup" && s === "shipped"))
  // Spread status changes between the order date and the demo clock (never in the future)
  const start = new Date(daysAgo(seed.day, seed.hour, 5)).getTime()
  const end = Math.min(new Date(DEMO_NOW).getTime() - 45 * 60_000, start + Math.max(seed.day, 0.2) * 0.8 * 86_400_000)
  const history = reached.map((status, step) => ({
    status,
    date: new Date(reached.length === 1 ? start : start + ((end - start) * step) / (reached.length - 1)).toISOString(),
    note: step === 0 ? "Pedido recibido desde la tienda virtual" : "",
    userId: step === 0 ? undefined : "usr_admin",
  }))
  if (seed.status === "cancelled") {
    history.push({ status: "cancelled", date: daysAgo(seed.day - 1, 12), note: seed.notes ?? "", userId: "usr_owner" })
  }
  return {
    id: `ord_${String(index + 1).padStart(3, "0")}`,
    storeId,
    number: `P-${String(2040 + index)}`,
    customerId: seed.customerId,
    date: daysAgo(seed.day, seed.hour, 5),
    items,
    subtotal: totals.subtotal,
    shipping,
    total: totals.total,
    status: seed.status,
    deliveryMethod: seed.delivery,
    address: seed.delivery === "delivery" ? `${customer.city}, dirección registrada por el cliente` : "Recoge en tienda",
    paymentMethod: seed.payment,
    notes: seed.notes ?? "",
    history,
  }
})

// A delivered online order becomes a sale (online channel), keeping sales and orders consistent.
const delivered = orders.find((o) => o.status === "delivered")
if (delivered) {
  const items = delivered.items.map((item) => saleLine(item.variantId, item.quantity))
  const totals = computeTotals(items)
  sales.push({
    id: "sal_online_001",
    storeId,
    number: `V-${1000 + sales.length + 1}`,
    date: delivered.history[delivered.history.length - 1].date,
    customerId: delivered.customerId,
    sellerId: "usr_admin",
    channel: "online",
    items,
    ...totals,
    paymentMethod: delivered.paymentMethod,
    status: "completed",
    orderId: delivered.id,
  })
  sales.sort((a, b) => a.date.localeCompare(b.date))
}

/* ------------------------------------------------------------------ */
/* Purchases                                                           */
/* ------------------------------------------------------------------ */

function purchaseItem(variantId: string, quantity: number, received: number) {
  const line = saleLine(variantId, quantity)
  return { variantId, productId: line.productId, productName: line.productName, variantLabel: line.variantLabel, quantity, received, unitCost: line.unitCost }
}

export const purchases: Purchase[] = [
  {
    id: "pur_001", storeId, number: "OC-0031", supplierId: "sup_01", status: "received", createdAt: daysAgo(20, 9), expectedAt: daysAgo(10),
    items: [purchaseItem("var_01_BLA_M", 6, 6), purchaseItem("var_01_ARE_M", 4, 4), purchaseItem("var_08_AZU_M", 5, 5)],
    notes: "Reposición colección lino.", receipts: [{ date: daysAgo(9, 15), userId: "usr_admin", units: 15, note: "Recepción completa, sin novedades." }],
  },
  {
    id: "pur_002", storeId, number: "OC-0032", supplierId: "sup_02", status: "partial", createdAt: daysAgo(12, 11), expectedAt: daysAgo(2),
    items: [purchaseItem("var_09_IND_8", 8, 8), purchaseItem("var_09_IND_10", 8, 4), purchaseItem("var_14_IND_M", 5, 0)],
    notes: "El proveedor despachó en dos entregas.", receipts: [{ date: daysAgo(2, 10), userId: "usr_admin", units: 12, note: "Llegaron 12 de 21 unidades. Resto pendiente." }],
  },
  {
    id: "pur_003", storeId, number: "OC-0033", supplierId: "sup_03", status: "ordered", createdAt: daysAgo(4, 16), expectedAt: daysAgo(-3),
    items: [purchaseItem("var_17_CAM_Única", 6, 0), purchaseItem("var_17_NEG_Única", 4, 0), purchaseItem("var_18_CAM_Única", 10, 0)],
    notes: "", receipts: [],
  },
  {
    id: "pur_004", storeId, number: "OC-0034", supplierId: "sup_04", status: "draft", createdAt: daysAgo(1, 17), expectedAt: daysAgo(-12),
    items: [purchaseItem("var_05_TER_S", 4, 0), purchaseItem("var_05_TER_M", 6, 0), purchaseItem("var_05_NEG_M", 4, 0)],
    notes: "Pendiente confirmar precios con el taller.", receipts: [],
  },
  {
    id: "pur_005", storeId, number: "OC-0030", supplierId: "sup_02", status: "cancelled", createdAt: daysAgo(35, 9), expectedAt: daysAgo(20),
    items: [purchaseItem("var_11_AZU_12", 6, 0)],
    notes: "Cancelada: el proveedor no tenía la referencia.", receipts: [],
  },
]

/* ------------------------------------------------------------------ */
/* Inventory movements                                                 */
/* ------------------------------------------------------------------ */

type MovementSeed = Omit<InventoryMovement, "id" | "storeId" | "balanceAfter" | "productId">

const manualMovements: MovementSeed[] = [
  { variantId: "var_01_BLA_M", type: "purchase", quantity: 6, reason: "Recepción de compra", note: "", userId: "usr_admin", date: daysAgo(9, 15, 5), reference: { kind: "purchase", id: "pur_001", label: "OC-0031" } },
  { variantId: "var_01_ARE_M", type: "purchase", quantity: 4, reason: "Recepción de compra", note: "", userId: "usr_admin", date: daysAgo(9, 15, 6), reference: { kind: "purchase", id: "pur_001", label: "OC-0031" } },
  { variantId: "var_08_AZU_M", type: "purchase", quantity: 5, reason: "Recepción de compra", note: "", userId: "usr_admin", date: daysAgo(9, 15, 7), reference: { kind: "purchase", id: "pur_001", label: "OC-0031" } },
  { variantId: "var_09_IND_8", type: "purchase", quantity: 8, reason: "Recepción parcial de compra", note: "", userId: "usr_admin", date: daysAgo(2, 10, 15), reference: { kind: "purchase", id: "pur_002", label: "OC-0032" } },
  { variantId: "var_09_IND_10", type: "purchase", quantity: 4, reason: "Recepción parcial de compra", note: "Faltan 4 unidades", userId: "usr_admin", date: daysAgo(2, 10, 16), reference: { kind: "purchase", id: "pur_002", label: "OC-0032" } },
  { variantId: "var_04_NEG_M", type: "entry", quantity: 10, reason: "Ingreso por producción propia", note: "Lote estampado en taller local", userId: "usr_owner", date: daysAgo(6, 9, 30), reference: { kind: "manual", id: "mov_manual_1", label: "Manual" } },
  { variantId: "var_04_BLA_S", type: "entry", quantity: 8, reason: "Ingreso por producción propia", note: "", userId: "usr_owner", date: daysAgo(6, 9, 35), reference: { kind: "manual", id: "mov_manual_1", label: "Manual" } },
  { variantId: "var_13_CAM_L", type: "exit", quantity: -1, reason: "Préstamo para sesión de fotos", note: "Regresa el lunes", userId: "usr_owner", date: daysAgo(5, 14, 0), reference: { kind: "manual", id: "mov_manual_2", label: "Manual" } },
  { variantId: "var_19_AZU_Única", type: "exit", quantity: -2, reason: "Obsequio a clientas frecuentes", note: "Campaña de fidelización", userId: "usr_owner", date: daysAgo(8, 11, 0), reference: { kind: "manual", id: "mov_manual_3", label: "Manual" } },
  { variantId: "var_02_AZU_L", type: "adjustment", quantity: -1, reason: "Diferencia en conteo físico", note: "Conteo mensual de inventario", userId: "usr_admin", date: daysAgo(1, 19, 0), reference: { kind: "manual", id: "mov_adj_1", label: "Conteo" } },
  { variantId: "var_12_ARE_M", type: "adjustment", quantity: 2, reason: "Diferencia en conteo físico", note: "Unidades encontradas en bodega", userId: "usr_admin", date: daysAgo(1, 19, 5), reference: { kind: "manual", id: "mov_adj_1", label: "Conteo" } },
  { variantId: "var_07_MAR_S", type: "damage", quantity: -1, reason: "Prenda dañada", note: "Mancha que no salió en lavandería", userId: "usr_admin", date: daysAgo(4, 16, 30), reference: { kind: "manual", id: "mov_dmg_1", label: "Daño" } },
]

if (returns[0]) {
  manualMovements.push({
    variantId: returns[0].items[0].variantId,
    type: "return",
    quantity: 1,
    reason: "Devolución de cliente",
    note: "Producto en buen estado, vuelve a inventario",
    userId: "usr_admin",
    date: returns[0].date,
    reference: { kind: "return", id: returns[0].id, label: returns[0].number },
  })
}

const recentSaleMovements: MovementSeed[] = sales
  .filter((sale) => sale.status !== "voided" && sale.date >= daysAgo(10, 0))
  .flatMap((sale) =>
    sale.items.map((item) => ({
      variantId: item.variantId,
      type: "sale" as const,
      quantity: -item.quantity,
      reason: sale.channel === "online" ? "Venta de pedido en línea" : "Venta en punto de venta",
      note: "",
      userId: sale.sellerId,
      date: sale.date,
      reference: { kind: "sale" as const, id: sale.id, label: sale.number },
    })),
  )

/**
 * Builds balances backwards from the current stock so that every movement
 * explains the stock it left behind. If history would require negative
 * stock, the current stock is raised so the ledger stays consistent.
 */
function buildMovements(seeds: MovementSeed[]): InventoryMovement[] {
  const byVariant = new Map<string, MovementSeed[]>()
  for (const seed of seeds) {
    const list = byVariant.get(seed.variantId) ?? []
    list.push(seed)
    byVariant.set(seed.variantId, list)
  }
  const result: InventoryMovement[] = []
  for (const [variantId, list] of byVariant) {
    const variant = variantById.get(variantId)
    if (!variant) continue
    const ordered = [...list].sort((a, b) => b.date.localeCompare(a.date))
    // Lowest balance reached going backwards from stock 0
    let running = 0
    let lowest = 0
    for (const m of ordered) {
      running -= m.quantity
      lowest = Math.min(lowest, running)
    }
    if (variant.stock + lowest < 0) variant.stock = -lowest
    let balance = variant.stock
    for (const m of ordered) {
      result.push({ ...m, id: "", storeId, productId: variant.productId, balanceAfter: balance })
      balance -= m.quantity
    }
  }
  return result
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((m, index, all) => ({ ...m, id: `mov_${String(all.length - index).padStart(4, "0")}` }))
}

export const movements: InventoryMovement[] = buildMovements([...manualMovements, ...recentSaleMovements])

/* ------------------------------------------------------------------ */
/* Cash register                                                       */
/* ------------------------------------------------------------------ */

function sessionFor(day: number, id: string, open: boolean, difference = 0): CashSession {
  const daySales = sales.filter((s) => s.channel === "pos" && s.status !== "voided" && s.date >= daysAgo(day, 0) && s.date <= daysAgo(day, 23, 59))
  const opening = 300000
  const movementsList: CashSession["movements"] = [
    { id: `${id}_open`, type: "opening", amount: opening, concept: "Base de apertura", date: daysAgo(day, 9, 45), userId: "usr_seller", paymentMethod: "cash" },
    ...daySales.map((sale) => ({
      id: `${id}_${sale.id}`,
      type: "sale" as const,
      amount: sale.total,
      concept: `Venta ${sale.number}`,
      date: sale.date,
      userId: sale.sellerId,
      paymentMethod: sale.paymentMethod,
    })),
    { id: `${id}_exp`, type: "expense", amount: 18000, concept: "Compra de bolsas y papel seda", date: daysAgo(day, 13, 10), userId: "usr_seller", paymentMethod: "cash" },
  ]
  if (day === 0) {
    movementsList.push({ id: `${id}_inc`, type: "income", amount: 50000, concept: "Ingreso de sencillo desde caja fuerte", date: daysAgo(0, 12, 0), userId: "usr_owner", paymentMethod: "cash" })
  }
  movementsList.sort((a, b) => a.date.localeCompare(b.date))
  const expectedCash = movementsList.reduce((acc, m) => {
    if (m.paymentMethod !== "cash") return acc
    return m.type === "expense" || m.type === "refund" ? acc - m.amount : acc + m.amount
  }, 0)
  return {
    id,
    storeId,
    register: "Caja principal",
    openedAt: daysAgo(day, 9, 45),
    closedAt: open ? null : daysAgo(day, 20, 5),
    openedBy: "usr_seller",
    closedBy: open ? undefined : "usr_owner",
    openingAmount: opening,
    countedAmount: open ? undefined : expectedCash + difference,
    status: open ? "open" : "closed",
    movements: movementsList,
  }
}

export const cashSessions: CashSession[] = [
  sessionFor(0, "cs_0004", true),
  sessionFor(1, "cs_0003", false),
  sessionFor(2, "cs_0002", false, -5000),
  sessionFor(3, "cs_0001", false),
]
