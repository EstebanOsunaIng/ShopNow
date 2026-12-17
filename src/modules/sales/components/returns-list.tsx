"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { StatCard } from "@/components/shared/stat-card"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { PAYMENT_METHOD } from "@/config/labels"
import { formatDateTime, formatMoney } from "@/lib/format"
import type { SaleReturn } from "@/types/domain"

export function ReturnsList() {
  const returns = useCollection("returns")
  const sales = useCollection("sales")
  const { userById } = useLookups()
  const [lookup, setLookup] = useState("")
  const found = useMemo(() => {
    const q = lookup.trim().toUpperCase()
    if (q.length < 3) return null
    return sales.find((s) => s.number.toUpperCase() === q || s.number.toUpperCase() === `V-${q}`) ?? "none"
  }, [lookup, sales])

  const columns: Column<SaleReturn>[] = [
    { id: "number", header: "Devolución", sortValue: (r) => r.number, cell: (r) => <span className="font-medium">{r.number}</span> },
    { id: "date", header: "Fecha", sortValue: (r) => r.date, cell: (r) => <span className="text-muted-foreground">{formatDateTime(r.date)}</span> },
    { id: "sale", header: "Venta", cell: (r) => <Link href={`/sales/${r.saleId}`} className="text-highlight hover:underline">{sales.find((s) => s.id === r.saleId)?.number}</Link> },
    { id: "items", header: "Prendas", hideOnMobile: true, cell: (r) => <div className="max-w-72 space-y-0.5">{r.items.map((i) => <p key={i.variantId} className="truncate text-xs">{i.quantity} × {i.productName} · {i.variantLabel} <StatusBadge tone={i.condition === "resellable" ? "success" : "danger"} dot={false} className="ml-1 px-1.5 py-0 text-[10px]">{i.condition === "resellable" ? "Buen estado" : "Dañada"}</StatusBadge></p>)}</div> },
    { id: "reason", header: "Motivo", hideOnMobile: true, cell: (r) => <span className="text-muted-foreground">{r.reason}</span> },
    { id: "user", header: "Registró", hideOnMobile: true, cell: (r) => userById.get(r.userId)?.name },
    { id: "refund", header: "Reembolso", align: "right", sortValue: (r) => r.amount, cell: (r) => <div><p className="font-medium">{formatMoney(r.amount)}</p><p className="text-xs text-muted-foreground">{PAYMENT_METHOD[r.refundMethod].label}</p></div> },
  ]

  return (
    <>
      <PageHeader title="Devoluciones" description="Cambios y devoluciones con motivo, estado de la prenda y movimiento de inventario asociado." back={{ href: "/sales", label: "Ventas" }} />
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Devoluciones registradas" value={String(returns.length)} />
          <StatCard label="Valor reembolsado" value={formatMoney(returns.reduce((a, r) => a + r.amount, 0))} />
        </div>
        <Section title="Nueva devolución" description="Busca la venta por su número (ej. V-1140).">
          <form onSubmit={(e) => e.preventDefault()} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={lookup} onChange={(e) => setLookup(e.target.value)} className="pl-8" placeholder="V-1140" aria-label="Número de venta" />
            </div>
          </form>
          {found === "none" ? <p className="mt-2 text-xs text-danger">No existe una venta con ese número.</p> : null}
          {found && found !== "none" ? (
            <div className="mt-3 flex items-center justify-between rounded-md border px-3 py-2 text-sm">
              <span><span className="font-medium">{found.number}</span> · {formatMoney(found.total)}</span>
              <Button size="sm" asChild><Link href={`/sales/${found.id}`}>Abrir venta</Link></Button>
            </div>
          ) : null}
        </Section>
      </div>
      <DataTable rows={returns} columns={columns} getRowId={(r) => r.id} initialSort={{ id: "date", desc: true }} emptyTitle="No hay devoluciones registradas" emptyDescription="Las devoluciones se inician desde el detalle de una venta." />
    </>
  )
}
