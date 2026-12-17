"use client"

import { useMemo, useState } from "react"
import { PageHeader } from "@/components/shared/page-header"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { NotFoundState } from "@/components/shared/not-found-state"
import { useCollection } from "@/stores/demo-store"
import { formatMoney } from "@/lib/format"
import { CustomerHistoryTable, toHistory } from "./customer-history-table"

export function CustomerHistory({ id }: { id: string }) {
  const customers = useCollection("customers")
  const sales = useCollection("sales")
  const orders = useCollection("orders")
  const [kind, setKind] = useState(ALL)
  const customer = customers.find((c) => c.id === id)
  const rows = useMemo(() => toHistory(sales.filter((s) => s.customerId === id), orders.filter((o) => o.customerId === id)).filter((r) => kind === ALL || r.kind === kind), [sales, orders, id, kind])
  if (!customer) return <NotFoundState title="Cliente no encontrado" backHref="/customers" backLabel="Ver clientes" />
  const total = rows.filter((r) => r.kind === "sale" && r.ref.status !== "voided").reduce((a, r) => a + r.ref.total, 0)
  return (
    <>
      <PageHeader back={{ href: `/customers/${id}`, label: customer.name }} title="Historial de compras" description={`Todas las ventas y pedidos de ${customer.name}.`} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <FilterSelect label="Tipo" value={kind} onChange={setKind} allLabel="Ventas y pedidos" options={[{ value: "sale", label: "Solo ventas" }, { value: "order", label: "Solo pedidos" }]} />
        <p className="text-sm text-muted-foreground">{rows.length} registros · ventas por <span className="tabular font-medium text-foreground">{formatMoney(total)}</span></p>
      </div>
      <CustomerHistoryTable rows={rows} pageSize={15} />
    </>
  )
}
