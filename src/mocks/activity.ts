import type { ActivityEvent } from "@/types/domain"
import { formatMoney } from "@/lib/format"
import { daysAgo } from "@/lib/demo-clock"
import { DEMO_STORE_ID } from "./ids"
import { movements, orders, purchases, sales } from "./transactions"
import { MOVEMENT_TYPE, ORDER_STATUS } from "@/config/labels"

const storeId = DEMO_STORE_ID

/** Initial activity feed, derived from the mock transactions so it stays consistent. */
export function buildActivity(): ActivityEvent[] {
  const recentSales = sales.filter((s) => s.date >= daysAgo(3, 0)).map<ActivityEvent>((s) => ({
    id: `act_${s.id}`,
    storeId,
    kind: "sale",
    title: `Venta ${s.number} registrada`,
    detail: `${s.items.length} ${s.items.length === 1 ? "línea" : "líneas"} · ${formatMoney(s.total)}`,
    date: s.date,
    userId: s.sellerId,
    href: `/sales/${s.id}`,
  }))
  const orderEvents = orders.flatMap((o) =>
    o.history
      .filter((h) => h.date >= daysAgo(10, 0))
      .map<ActivityEvent>((h, index) => ({
        id: `act_${o.id}_${index}`,
        storeId,
        kind: "order",
        title: index === 0 ? `Nuevo pedido ${o.number}` : `Pedido ${o.number}: ${ORDER_STATUS[h.status].label.toLowerCase()}`,
        detail: index === 0 ? `Pedido desde la tienda virtual · ${formatMoney(o.total)}` : h.note || "Cambio de estado",
        date: h.date,
        userId: h.userId ?? null,
        href: `/orders/${o.id}`,
      })),
  )
  const inventoryEvents = movements
    .filter((m) => m.type !== "sale")
    .map<ActivityEvent>((m) => ({
      id: `act_${m.id}`,
      storeId,
      kind: "inventory",
      title: `${MOVEMENT_TYPE[m.type].label}: ${m.quantity > 0 ? "+" : ""}${m.quantity} u.`,
      detail: m.reason,
      date: m.date,
      userId: m.userId,
      href: `/inventory/movements`,
    }))
  const purchaseEvents = purchases
    .filter((p) => p.status !== "cancelled")
    .map<ActivityEvent>((p) => ({
      id: `act_${p.id}`,
      storeId,
      kind: "purchase",
      title: `Orden de compra ${p.number} creada`,
      detail: `${p.items.length} referencias`,
      date: p.createdAt,
      userId: "usr_admin",
      href: `/purchases/${p.id}`,
    }))
  const misc: ActivityEvent[] = [
    { id: "act_cash_open", storeId, kind: "cash", title: "Caja principal abierta", detail: "Base de apertura de $ 300.000", date: daysAgo(0, 9, 45), userId: "usr_seller", href: "/cash-register" },
    { id: "act_settings_1", storeId, kind: "settings", title: "Se actualizaron las políticas de cambios", detail: "Configuración de la tienda", date: daysAgo(5, 17, 0), userId: "usr_owner", href: "/settings" },
    { id: "act_customer_1", storeId, kind: "customer", title: "Nueva clienta registrada", detail: "Paula Correa se registró desde la tienda virtual", date: daysAgo(6, 12, 0), userId: null, href: "/customers/cus_12" },
  ]
  return [...recentSales, ...orderEvents, ...inventoryEvents, ...purchaseEvents, ...misc].sort((a, b) => b.date.localeCompare(a.date))
}
