"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { StatCard } from "@/components/shared/stat-card"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { PURCHASE_STATUS } from "@/config/labels"
import { matches } from "@/lib/search"
import { formatDate, formatMoney } from "@/lib/format"
import { purchaseProgress, purchaseTotal } from "../domain/purchases"
import { NewPurchaseDialog } from "./new-purchase-dialog"
import type { Purchase, PurchaseStatus } from "@/types/domain"

export function PurchasesList() {
  const purchases = useCollection("purchases")
  const suppliers = useCollection("suppliers")
  const { supplierById } = useLookups()
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState(ALL)
  const [supplier, setSupplier] = useState(ALL)

  const rows = useMemo(
    () => purchases.filter((p) => (status === ALL || p.status === status) && (supplier === ALL || p.supplierId === supplier) && matches(query, p.number, supplierById.get(p.supplierId)?.name, ...p.items.map((i) => i.productName))),
    [purchases, status, supplier, query, supplierById],
  )
  const open = purchases.filter((p) => p.status === "ordered" || p.status === "partial")
  const pendingUnits = open.reduce((a, p) => a + p.items.reduce((x, i) => x + i.quantity - i.received, 0), 0)

  const columns: Column<Purchase>[] = [
    { id: "number", header: "Orden", sortValue: (p) => p.number, cell: (p) => <Link href={`/purchases/${p.id}`} className="font-medium text-highlight hover:underline">{p.number}</Link> },
    { id: "supplier", header: "Proveedor", sortValue: (p) => supplierById.get(p.supplierId)?.name ?? "", cell: (p) => supplierById.get(p.supplierId)?.name },
    { id: "created", header: "Creada", hideOnMobile: true, sortValue: (p) => p.createdAt, cell: (p) => <span className="text-muted-foreground">{formatDate(p.createdAt)}</span> },
    { id: "expected", header: "Llegada estimada", hideOnMobile: true, sortValue: (p) => p.expectedAt, cell: (p) => <span className="text-muted-foreground">{formatDate(p.expectedAt)}</span> },
    {
      id: "progress",
      header: "Recibido",
      hideOnMobile: true,
      cell: (p) => {
        const pr = purchaseProgress(p)
        return (
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-success" style={{ width: `${pr.ratio * 100}%` }} /></div>
            <span className="tabular text-xs text-muted-foreground">{pr.received}/{pr.ordered}</span>
          </div>
        )
      },
    },
    { id: "total", header: "Total", align: "right", sortValue: (p) => purchaseTotal(p), cell: (p) => formatMoney(purchaseTotal(p)) },
    { id: "status", header: "Estado", sortValue: (p) => p.status, cell: (p) => <StatusBadge tone={PURCHASE_STATUS[p.status].tone}>{PURCHASE_STATUS[p.status].label}</StatusBadge> },
  ]

  return (
    <>
      <PageHeader
        title="Órdenes de compra"
        description="Pedidos a proveedores y recepción de mercancía."
        actions={<><Button variant="outline" asChild><Link href="/suppliers"><Users /> Proveedores</Link></Button><NewPurchaseDialog /></>}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Órdenes abiertas" value={String(open.length)} hint="Enviadas o con recepción parcial" />
        <StatCard label="Unidades por recibir" value={String(pendingUnits)} />
        <StatCard label="Comprometido en órdenes abiertas" value={formatMoney(open.reduce((a, p) => a + purchaseTotal(p), 0))} className="col-span-2 lg:col-span-1" />
      </div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Número, proveedor o producto" />
        <FilterSelect label="Estado" value={status} onChange={setStatus} allLabel="Todos los estados" options={(Object.keys(PURCHASE_STATUS) as PurchaseStatus[]).map((s) => ({ value: s, label: PURCHASE_STATUS[s].label }))} />
        <FilterSelect label="Proveedor" value={supplier} onChange={setSupplier} allLabel="Todos los proveedores" options={suppliers.map((s) => ({ value: s.id, label: s.name }))} className="sm:w-56" />
      </div>
      <DataTable rows={rows} columns={columns} getRowId={(p) => p.id} rowHref={(p) => `/purchases/${p.id}`} initialSort={{ id: "created", desc: true }} />
    </>
  )
}
