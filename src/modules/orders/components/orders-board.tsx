"use client"

import Link from "next/link"
import { List, MapPin, Store } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { ORDER_STATUS } from "@/config/labels"
import { formatMoney, formatRelative } from "@/lib/format"
import { DEMO_NOW } from "@/lib/demo-clock"
import { OrderActions } from "./order-actions"
import type { OrderStatus } from "@/types/domain"
import { cn } from "@/lib/utils"

const COLUMNS: OrderStatus[] = ["pending", "confirmed", "preparing", "ready", "shipped", "delivered"]
const ACCENT: Record<OrderStatus, string> = {
  pending: "bg-warning",
  confirmed: "bg-info",
  preparing: "bg-primary",
  ready: "bg-primary",
  shipped: "bg-info",
  delivered: "bg-success",
  cancelled: "bg-danger",
}

export function OrdersBoard() {
  const orders = useCollection("orders")
  const { customerById } = useLookups()

  return (
    <>
      <PageHeader
        title="Seguimiento de pedidos"
        description="Avanza cada pedido por su flujo. Los cambios se reflejan de inmediato en el detalle y en el historial."
        back={{ href: "/orders", label: "Pedidos" }}
        actions={<Button variant="outline" asChild><Link href="/orders"><List /> Vista de lista</Link></Button>}
      />
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="grid min-w-[1100px] grid-cols-6 gap-3">
          {COLUMNS.map((status) => {
            const list = orders.filter((o) => o.status === status)
            return (
              <section key={status} aria-label={ORDER_STATUS[status].label} className="flex min-h-80 flex-col rounded-lg bg-muted/50 p-2">
                <header className="mb-2 flex items-center gap-2 px-1.5 py-1">
                  <span className={cn("size-2 rounded-full", ACCENT[status])} aria-hidden />
                  <h2 className="text-xs font-semibold">{ORDER_STATUS[status].label}</h2>
                  <span className="tabular ml-auto text-xs text-muted-foreground">{list.length}</span>
                </header>
                <ul className="space-y-2">
                  {list.map((o) => (
                    <li key={o.id} className="rounded-md border bg-card p-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <Link href={`/orders/${o.id}`} className="text-sm font-semibold hover:underline">{o.number}</Link>
                        <span className="text-[11px] text-muted-foreground">{formatRelative(o.date, DEMO_NOW)}</span>
                      </div>
                      <p className="mt-1 truncate text-sm">{customerById.get(o.customerId)?.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        {o.deliveryMethod === "pickup" ? <Store className="size-3" aria-hidden /> : <MapPin className="size-3" aria-hidden />}
                        {o.deliveryMethod === "pickup" ? "Recoge" : "Domicilio"} · {o.items.reduce((a, i) => a + i.quantity, 0)} art. · {formatMoney(o.total)}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5 [&_button]:h-7 [&_button]:px-2 [&_button]:text-xs">
                        <OrderActions order={o} size="sm" compact />
                      </div>
                    </li>
                  ))}
                  {list.length === 0 ? <li className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">Sin pedidos</li> : null}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Cancelados: {orders.filter((o) => o.status === "cancelled").length}. Consulta la lista para verlos.</p>
    </>
  )
}
