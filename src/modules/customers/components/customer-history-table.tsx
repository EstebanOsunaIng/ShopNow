"use client"

import Link from "next/link"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { ORDER_STATUS, PAYMENT_METHOD, SALE_STATUS } from "@/config/labels"
import { formatDateTime, formatMoney } from "@/lib/format"
import type { Order, Sale } from "@/types/domain"

export type HistoryRow =
  | { kind: "sale"; id: string; date: string; ref: Sale }
  | { kind: "order"; id: string; date: string; ref: Order }

export function toHistory(sales: Sale[], orders: Order[]): HistoryRow[] {
  return [
    ...sales.map((s) => ({ kind: "sale" as const, id: s.id, date: s.date, ref: s })),
    ...orders.map((o) => ({ kind: "order" as const, id: o.id, date: o.date, ref: o })),
  ].sort((a, b) => b.date.localeCompare(a.date))
}

export function CustomerHistoryTable({ rows, pageSize = 10 }: { rows: HistoryRow[]; pageSize?: number }) {
  const columns: Column<HistoryRow>[] = [
    { id: "date", header: "Fecha", sortValue: (r) => r.date, cell: (r) => <span className="text-muted-foreground">{formatDateTime(r.date)}</span> },
    { id: "type", header: "Tipo", cell: (r) => (r.kind === "sale" ? (r.ref.channel === "online" ? "Venta en línea" : "Compra en tienda") : "Pedido en línea") },
    { id: "number", header: "Número", cell: (r) => <Link href={r.kind === "sale" ? `/sales/${r.id}` : `/orders/${r.id}`} className="font-medium text-highlight hover:underline">{r.ref.number}</Link> },
    { id: "items", header: "Productos", hideOnMobile: true, cell: (r) => <span className="block max-w-72 truncate text-muted-foreground">{r.ref.items.map((i) => `${i.quantity}× ${i.productName}`).join(", ")}</span> },
    { id: "pay", header: "Pago", hideOnMobile: true, cell: (r) => PAYMENT_METHOD[r.ref.paymentMethod].label },
    { id: "total", header: "Total", align: "right", sortValue: (r) => r.ref.total, cell: (r) => formatMoney(r.ref.total) },
    {
      id: "status",
      header: "Estado",
      cell: (r) => (r.kind === "sale" ? <StatusBadge tone={SALE_STATUS[r.ref.status].tone}>{SALE_STATUS[r.ref.status].label}</StatusBadge> : <StatusBadge tone={ORDER_STATUS[r.ref.status].tone}>{ORDER_STATUS[r.ref.status].label}</StatusBadge>),
    },
  ]
  return <DataTable rows={rows} columns={columns} getRowId={(r) => `${r.kind}-${r.id}`} pageSize={pageSize} initialSort={{ id: "date", desc: true }} emptyTitle="Sin compras ni pedidos" emptyDescription="Cuando este cliente compre aparecerá aquí." />
}
