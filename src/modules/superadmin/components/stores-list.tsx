"use client"

import { useMemo, useState } from "react"
import { PageHeader } from "@/components/shared/page-header"
import { DataTable, type Column } from "@/components/shared/data-table"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { StatusBadge } from "@/components/shared/status-badge"
import { StoreMonogram } from "@/components/shared/brand"
import { STORE_STATUS, SUBSCRIPTION_STATUS } from "@/config/labels"
import { formatMoneyCompact, formatNumber, formatShortDate } from "@/lib/format"
import { matches } from "@/lib/search"
import { useCollection } from "@/stores/demo-store"
import type { Store } from "@/types/domain"
import { StoreStatusAction } from "./store-status-action"

export function StoresList() {
  const stores = useCollection("stores")
  const plans = useCollection("plans")
  const subscriptions = useCollection("subscriptions")
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState(ALL)
  const [plan, setPlan] = useState(ALL)

  const rows = useMemo(
    () =>
      stores.filter(
        (s) => (status === ALL || s.status === status) && (plan === ALL || s.planId === plan) && matches(query, s.name, s.slug, s.city, s.ownerName),
      ),
    [stores, status, plan, query],
  )

  const columns: Column<Store>[] = [
    {
      id: "name",
      header: "Tienda",
      sortValue: (s) => s.name,
      cell: (s) => (
        <span className="flex items-center gap-2.5">
          <StoreMonogram name={s.name} color={s.brandColor} />
          <span className="min-w-0">
            <span className="block font-medium">{s.name}</span>
            <span className="block text-xs text-muted-foreground">/{s.slug}</span>
          </span>
        </span>
      ),
    },
    { id: "city", header: "Ciudad", sortValue: (s) => s.city, cell: (s) => s.city, hideOnMobile: true },
    { id: "plan", header: "Plan", sortValue: (s) => s.planId, cell: (s) => plans.find((p) => p.id === s.planId)?.name ?? "—", hideOnMobile: true },
    {
      id: "billing",
      header: "Facturación",
      hideOnMobile: true,
      cell: (s) => {
        const sub = subscriptions.find((x) => x.storeId === s.id)
        return sub ? <StatusBadge tone={SUBSCRIPTION_STATUS[sub.status].tone} dot={false}>{SUBSCRIPTION_STATUS[sub.status].label}</StatusBadge> : "—"
      },
    },
    { id: "gmv", header: "Ventas 30 d", align: "right", sortValue: (s) => s.metrics.monthlyGMV, cell: (s) => <span className="tabular">{formatMoneyCompact(s.metrics.monthlyGMV)}</span> },
    { id: "orders", header: "Pedidos 30 d", align: "right", sortValue: (s) => s.metrics.orders30d, cell: (s) => <span className="tabular">{formatNumber(s.metrics.orders30d)}</span>, hideOnMobile: true },
    { id: "created", header: "Creada", sortValue: (s) => s.createdAt, cell: (s) => formatShortDate(s.createdAt), hideOnMobile: true },
    { id: "status", header: "Estado", sortValue: (s) => s.status, cell: (s) => <StatusBadge tone={STORE_STATUS[s.status].tone}>{STORE_STATUS[s.status].label}</StatusBadge> },
    {
      id: "actions",
      header: <span className="sr-only">Acciones</span>,
      align: "right",
      cell: (s) => (
        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
          <StoreStatusAction store={s} />
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader title="Tiendas" description={`${stores.length} tiendas registradas en la plataforma.`} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchInput value={query} onChange={setQuery} placeholder="Nombre, ciudad o propietario" className="sm:max-w-xs" />
        <FilterSelect label="Estado" allLabel="Todo estado" value={status} onChange={setStatus} options={Object.entries(STORE_STATUS).map(([value, d]) => ({ value, label: d.label }))} className="sm:w-44" />
        <FilterSelect label="Plan" allLabel="Todo plan" value={plan} onChange={setPlan} options={plans.map((p) => ({ value: p.id, label: p.name }))} className="sm:w-44" />
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(s) => s.id}
        rowHref={(s) => `/superadmin/stores/${s.id}`}
        initialSort={{ id: "gmv", desc: true }}
        emptyTitle="Sin tiendas"
        emptyDescription="Ninguna tienda coincide con los filtros."
      />
    </div>
  )
}
