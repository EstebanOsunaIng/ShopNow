"use client"

import Link from "next/link"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { useLookups } from "@/hooks/use-lookups"
import { MOVEMENT_TYPE } from "@/config/labels"
import { formatDateTime } from "@/lib/format"
import { variantLabel } from "@/modules/products/domain/variants"
import { ReferenceLink } from "./reference-link"
import type { InventoryMovement } from "@/types/domain"
import { cn } from "@/lib/utils"

export function MovementsTable({ rows, pageSize = 12, emptyTitle }: { rows: InventoryMovement[]; pageSize?: number; emptyTitle?: string }) {
  const { productById, variantById, userById } = useLookups()
  const columns: Column<InventoryMovement>[] = [
    { id: "date", header: "Fecha", sortValue: (m) => m.date, cell: (m) => <span className="text-muted-foreground">{formatDateTime(m.date)}</span> },
    { id: "type", header: "Tipo", sortValue: (m) => m.type, cell: (m) => <StatusBadge tone={MOVEMENT_TYPE[m.type].tone}>{MOVEMENT_TYPE[m.type].short}</StatusBadge> },
    {
      id: "product",
      header: "Producto",
      sortValue: (m) => productById.get(m.productId)?.name ?? "",
      cell: (m) => {
        const v = variantById.get(m.variantId)
        return (
          <div className="min-w-0">
            <Link href={`/products/${m.productId}`} className="block truncate hover:underline">{productById.get(m.productId)?.name}</Link>
            <span className="text-xs text-muted-foreground">{v ? variantLabel(v) : ""}</span>
          </div>
        )
      },
    },
    { id: "qty", header: "Cantidad", align: "right", sortValue: (m) => m.quantity, cell: (m) => <span className={cn("font-medium", m.quantity > 0 && "text-success")}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</span> },
    { id: "balance", header: "Saldo", align: "right", hideOnMobile: true, cell: (m) => m.balanceAfter },
    {
      id: "reason",
      header: "Motivo",
      hideOnMobile: true,
      cell: (m) => (
        <div className="max-w-64">
          <p className="truncate">{m.reason}</p>
          {m.note ? <p className="truncate text-xs text-muted-foreground">{m.note}</p> : null}
        </div>
      ),
    },
    { id: "ref", header: "Origen", hideOnMobile: true, cell: (m) => (m.reference ? <ReferenceLink reference={m.reference} /> : "—") },
    { id: "user", header: "Usuario", hideOnMobile: true, cell: (m) => <span className="text-muted-foreground">{userById.get(m.userId)?.name ?? "—"}</span> },
  ]
  return <DataTable rows={rows} columns={columns} getRowId={(m) => m.id} pageSize={pageSize} initialSort={{ id: "date", desc: true }} emptyTitle={emptyTitle} />
}
