"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { StatCard } from "@/components/shared/stat-card"
import { useCollection, useCurrentUser } from "@/stores/demo-store"
import { matches } from "@/lib/search"
import { formatDate, formatMoney, initials } from "@/lib/format"
import { customerMetrics, maskEmail, SEGMENT_LABEL, type CustomerMetrics } from "../domain/metrics"
import { CustomerFormDialog } from "./customer-form-dialog"
import type { Customer } from "@/types/domain"

type Row = Customer & { m: CustomerMetrics }
const SEGMENT_TONE = { vip: "primary", frequent: "success", occasional: "neutral", new: "info" } as const

export function CustomersList() {
  const customers = useCollection("customers")
  const sales = useCollection("sales")
  const orders = useCollection("orders")
  const products = useCollection("products")
  const user = useCurrentUser()
  const canSeeContact = user.role !== "SELLER"
  const [query, setQuery] = useState("")
  const [city, setCity] = useState(ALL)
  const [segment, setSegment] = useState(ALL)

  const rows: Row[] = useMemo(() => customers.map((c) => ({ ...c, m: customerMetrics(c, sales, orders, products) })), [customers, sales, orders, products])
  const filtered = rows.filter((c) => (city === ALL || c.city === city) && (segment === ALL || c.m.segment === segment) && matches(query, c.name, c.email, c.phone, c.document))
  const cities = [...new Set(customers.map((c) => c.city))].sort()
  const withPurchases = rows.filter((r) => r.m.purchases > 0)

  const columns: Column<Row>[] = [
    {
      id: "name",
      header: "Cliente",
      sortValue: (c) => c.name,
      cell: (c) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-8"><AvatarFallback className="bg-muted text-xs">{initials(c.name)}</AvatarFallback></Avatar>
          <div className="min-w-0">
            <Link href={`/customers/${c.id}`} className="block truncate font-medium hover:underline">{c.name}</Link>
            <span className="text-xs text-muted-foreground">{canSeeContact ? c.email : maskEmail(c.email)}</span>
          </div>
        </div>
      ),
    },
    { id: "phone", header: "Celular", hideOnMobile: true, cell: (c) => <span className="text-muted-foreground">{canSeeContact ? c.phone : "•••• " + c.phone.slice(-4)}</span> },
    { id: "city", header: "Ciudad", hideOnMobile: true, sortValue: (c) => c.city, cell: (c) => c.city },
    { id: "purchases", header: "Compras", align: "right", sortValue: (c) => c.m.purchases, cell: (c) => c.m.purchases },
    { id: "total", header: "Total comprado", align: "right", sortValue: (c) => c.m.totalSpent, cell: (c) => formatMoney(c.m.totalSpent) },
    { id: "last", header: "Última compra", hideOnMobile: true, sortValue: (c) => c.m.lastPurchase ?? "", cell: (c) => <span className="text-muted-foreground">{c.m.lastPurchase ? formatDate(c.m.lastPurchase) : "—"}</span> },
    { id: "segment", header: "Segmento", sortValue: (c) => c.m.segment, cell: (c) => <StatusBadge tone={SEGMENT_TONE[c.m.segment]}>{SEGMENT_LABEL[c.m.segment]}</StatusBadge> },
  ]

  return (
    <>
      <PageHeader
        title="Clientes"
        description={canSeeContact ? "Datos de contacto, historial de compras e indicadores de valor." : "Como vendedor ves los datos de contacto parcialmente ocultos."}
        actions={<CustomerFormDialog trigger={<Button><Plus /> Nuevo cliente</Button>} />}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Clientes registrados" value={String(customers.length)} />
        <StatCard label="Con compras" value={String(withPurchases.length)} />
        <StatCard label="Valor promedio por cliente" value={formatMoney(withPurchases.length ? Math.round(withPurchases.reduce((a, r) => a + r.m.totalSpent, 0) / withPurchases.length) : 0)} />
        <StatCard label="Clientes de alto valor" value={String(rows.filter((r) => r.m.segment === "vip").length)} hint="Más de $ 1.200.000 comprados" />
      </div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Nombre, correo, celular o documento" />
        <FilterSelect label="Ciudad" value={city} onChange={setCity} allLabel="Todas las ciudades" options={cities.map((c) => ({ value: c, label: c }))} />
        <FilterSelect label="Segmento" value={segment} onChange={setSegment} allLabel="Todos los segmentos" options={(Object.keys(SEGMENT_LABEL) as CustomerMetrics["segment"][]).map((s) => ({ value: s, label: SEGMENT_LABEL[s] }))} />
      </div>
      <DataTable rows={filtered} columns={columns} getRowId={(c) => c.id} rowHref={(c) => `/customers/${c.id}`} initialSort={{ id: "total", desc: true }} />
    </>
  )
}
