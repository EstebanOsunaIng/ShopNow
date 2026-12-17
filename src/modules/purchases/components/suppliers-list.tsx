"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Mail, Pencil, Phone, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { DetailList } from "@/components/shared/detail-list"
import { useCollection } from "@/stores/demo-store"
import { matches } from "@/lib/search"
import { formatDate, formatMoney } from "@/lib/format"
import { PURCHASE_STATUS } from "@/config/labels"
import { SupplierFormDialog } from "./supplier-form-dialog"
import { purchaseTotal } from "../domain/purchases"
import type { Supplier } from "@/types/domain"

export function SuppliersList() {
  const suppliers = useCollection("suppliers")
  const purchases = useCollection("purchases")
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = suppliers.find((s) => s.id === selectedId)

  const stats = useMemo(() => {
    const map = new Map<string, { count: number; total: number; open: number }>()
    for (const p of purchases) {
      const row = map.get(p.supplierId) ?? { count: 0, total: 0, open: 0 }
      if (p.status !== "cancelled") {
        row.count += 1
        row.total += purchaseTotal(p)
      }
      if (p.status === "ordered" || p.status === "partial") row.open += 1
      map.set(p.supplierId, row)
    }
    return map
  }, [purchases])

  const rows = suppliers.filter((s) => matches(query, s.name, s.contactName, s.city, s.taxId, s.categories.join(" ")))

  const columns: Column<Supplier>[] = [
    {
      id: "name",
      header: "Proveedor",
      sortValue: (s) => s.name,
      cell: (s) => (
        <button type="button" onClick={() => setSelectedId(s.id)} className="text-left">
          <span className="block font-medium hover:underline">{s.name}</span>
          <span className="text-xs text-muted-foreground">NIT {s.taxId}</span>
        </button>
      ),
    },
    { id: "contact", header: "Contacto", hideOnMobile: true, cell: (s) => <div><p>{s.contactName}</p><p className="text-xs text-muted-foreground">{s.phone}</p></div> },
    { id: "city", header: "Ciudad", hideOnMobile: true, sortValue: (s) => s.city, cell: (s) => s.city },
    { id: "cats", header: "Categorías", hideOnMobile: true, cell: (s) => <span className="text-muted-foreground">{s.categories.join(", ")}</span> },
    { id: "lead", header: "Entrega", align: "right", sortValue: (s) => s.leadTimeDays, cell: (s) => `${s.leadTimeDays} días` },
    { id: "open", header: "OC abiertas", align: "right", sortValue: (s) => stats.get(s.id)?.open ?? 0, cell: (s) => stats.get(s.id)?.open ?? 0 },
    { id: "total", header: "Comprado", align: "right", sortValue: (s) => stats.get(s.id)?.total ?? 0, cell: (s) => formatMoney(stats.get(s.id)?.total ?? 0) },
  ]

  return (
    <>
      <PageHeader
        title="Proveedores"
        description="Directorio de proveedores y su historial de órdenes de compra."
        actions={<SupplierFormDialog trigger={<Button><Plus /> Nuevo proveedor</Button>} />}
      />
      <div className="mb-3"><SearchInput value={query} onChange={setQuery} placeholder="Nombre, NIT, ciudad o categoría" /></div>
      <DataTable rows={rows} columns={columns} getRowId={(s) => s.id} initialSort={{ id: "name", desc: false }} />

      <Sheet open={Boolean(selected)} onOpenChange={(v) => !v && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle>{selected.name}</SheetTitle>
                <SheetDescription>{selected.city} · NIT {selected.taxId}</SheetDescription>
              </SheetHeader>
              <div className="space-y-6 px-4 pb-6">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" asChild><a href={`mailto:${selected.email}`}><Mail /> Correo</a></Button>
                  <Button variant="outline" size="sm" asChild><a href={`tel:${selected.phone.replace(/\s/g, "")}`}><Phone /> Llamar</a></Button>
                  <SupplierFormDialog supplier={selected} trigger={<Button variant="outline" size="sm"><Pencil /> Editar</Button>} />
                </div>
                <DetailList
                  columns={2}
                  items={[
                    { label: "Contacto", value: selected.contactName },
                    { label: "Teléfono", value: selected.phone },
                    { label: "Correo", value: selected.email },
                    { label: "Tiempo de entrega", value: `${selected.leadTimeDays} días` },
                    { label: "Categorías", value: selected.categories.join(", ") },
                    { label: "Total comprado", value: formatMoney(stats.get(selected.id)?.total ?? 0) },
                  ]}
                />
                <div>
                  <h3 className="mb-2 text-sm font-semibold">Órdenes de compra</h3>
                  <ul className="divide-y rounded-md border">
                    {purchases.filter((p) => p.supplierId === selected.id).map((p) => (
                      <li key={p.id}>
                        <Link href={`/purchases/${p.id}`} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/50">
                          <span>
                            <span className="block text-sm font-medium">{p.number}</span>
                            <span className="text-xs text-muted-foreground">{formatDate(p.createdAt)} · {formatMoney(purchaseTotal(p))}</span>
                          </span>
                          <StatusBadge tone={PURCHASE_STATUS[p.status].tone}>{PURCHASE_STATUS[p.status].label}</StatusBadge>
                        </Link>
                      </li>
                    ))}
                    {purchases.every((p) => p.supplierId !== selected.id) ? <li className="px-3 py-4 text-center text-sm text-muted-foreground">Sin órdenes todavía</li> : null}
                  </ul>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  )
}
