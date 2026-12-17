"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { KanbanSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { ORDER_STATUS } from "@/config/labels"
import { matches } from "@/lib/search"
import { formatDateTime, formatMoney } from "@/lib/format"
import type { Order, OrderStatus } from "@/types/domain"
import { cn } from "@/lib/utils"

const TABS: (OrderStatus | "all")[] = ["all", "pending", "confirmed", "preparing", "ready", "shipped", "delivered", "cancelled"]

export function OrdersList() {
  const orders = useCollection("orders")
  const { customerById } = useLookups()
  const [tab, setTab] = useState<(typeof TABS)[number]>("all")
  const [query, setQuery] = useState("")
  const [delivery, setDelivery] = useState(ALL)

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t, t === "all" ? orders.length : orders.filter((o) => o.status === t).length])), [orders])
  const rows = orders.filter((o) => (tab === "all" || o.status === tab) && (delivery === ALL || o.deliveryMethod === delivery) && matches(query, o.number, customerById.get(o.customerId)?.name, ...o.items.map((i) => i.productName)))

  const columns: Column<Order>[] = [
    { id: "number", header: "Pedido", sortValue: (o) => o.number, cell: (o) => <Link href={`/orders/${o.id}`} className="font-medium text-highlight hover:underline">{o.number}</Link> },
    { id: "customer", header: "Cliente", sortValue: (o) => customerById.get(o.customerId)?.name ?? "", cell: (o) => customerById.get(o.customerId)?.name },
    { id: "date", header: "Fecha", hideOnMobile: true, sortValue: (o) => o.date, cell: (o) => <span className="text-muted-foreground">{formatDateTime(o.date)}</span> },
    { id: "items", header: "Artículos", align: "right", hideOnMobile: true, cell: (o) => o.items.reduce((a, i) => a + i.quantity, 0) },
    { id: "delivery", header: "Entrega", hideOnMobile: true, cell: (o) => <span className="text-muted-foreground">{o.deliveryMethod === "pickup" ? "Recoge en tienda" : "Domicilio"}</span> },
    { id: "total", header: "Total", align: "right", sortValue: (o) => o.total, cell: (o) => formatMoney(o.total) },
    { id: "status", header: "Estado", sortValue: (o) => o.status, cell: (o) => <StatusBadge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</StatusBadge> },
  ]

  return (
    <>
      <PageHeader
        title="Pedidos en línea"
        description="Pedidos recibidos desde la tienda virtual. Un pedido pendiente no es una venta: reserva unidades hasta que se confirme o cancele."
        actions={<Button variant="outline" asChild><Link href="/orders/tracking"><KanbanSquare /> Tablero de seguimiento</Link></Button>}
      />
      <div className="mb-3 flex gap-1 overflow-x-auto border-b" role="tablist" aria-label="Estado del pedido">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={cn("-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground", tab === t && "border-primary font-medium text-foreground")}>
            {t === "all" ? "Todos" : ORDER_STATUS[t].label}
            <span className="tabular rounded-full bg-muted px-1.5 text-[11px]">{counts[t]}</span>
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={query} onChange={setQuery} placeholder="Número, cliente o producto" />
        <FilterSelect label="Entrega" value={delivery} onChange={setDelivery} allLabel="Toda forma de entrega" options={[{ value: "delivery", label: "Domicilio" }, { value: "pickup", label: "Recoge en tienda" }]} className="sm:w-52" />
      </div>
      <DataTable rows={rows} columns={columns} getRowId={(o) => o.id} rowHref={(o) => `/orders/${o.id}`} initialSort={{ id: "date", desc: true }} emptyTitle="No hay pedidos en este estado" />
    </>
  )
}
