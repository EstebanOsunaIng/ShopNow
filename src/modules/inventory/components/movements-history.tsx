"use client"

import { useMemo, useState } from "react"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { MOVEMENT_TYPE } from "@/config/labels"
import { matches } from "@/lib/search"
import { dayKey } from "@/lib/format"
import { InventoryTabs } from "./inventory-tabs"
import { MovementsTable } from "./movements-table"
import type { MovementType } from "@/types/domain"

export function MovementsHistory() {
  const movements = useCollection("movements")
  const products = useCollection("products")
  const { productById, variantById } = useLookups()
  const [query, setQuery] = useState("")
  const [type, setType] = useState(ALL)
  const [product, setProduct] = useState(ALL)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")

  const rows = useMemo(
    () =>
      movements.filter((m) => {
        const key = dayKey(m.date)
        const v = variantById.get(m.variantId)
        return (
          (type === ALL || m.type === type) &&
          (product === ALL || m.productId === product) &&
          (!from || key >= from) &&
          (!to || key <= to) &&
          matches(query, productById.get(m.productId)?.name, v?.sku, m.reason, m.note, m.reference?.label)
        )
      }),
    [movements, type, product, from, to, query, productById, variantById],
  )

  const net = rows.reduce((a, m) => a + m.quantity, 0)
  const filtered = query || type !== ALL || product !== ALL || from || to

  return (
    <>
      <PageHeader title="Historial de movimientos" description="Trazabilidad completa: cada cambio de existencias con su tipo, motivo, usuario y operación de origen." />
      <InventoryTabs />
      <div className="mb-3 flex flex-col gap-2 xl:flex-row xl:flex-wrap xl:items-end">
        <SearchInput value={query} onChange={setQuery} placeholder="Producto, SKU, motivo o referencia" className="xl:w-72" />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <FilterSelect label="Tipo de movimiento" value={type} onChange={setType} allLabel="Todos los tipos" options={(Object.keys(MOVEMENT_TYPE) as MovementType[]).map((t) => ({ value: t, label: MOVEMENT_TYPE[t].label }))} />
          <FilterSelect label="Producto" value={product} onChange={setProduct} allLabel="Todos los productos" options={products.map((p) => ({ value: p.id, label: p.name }))} className="sm:w-56" />
        </div>
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="mov-from" className="text-xs text-muted-foreground">Desde</Label>
            <Input id="mov-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-40" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="mov-to" className="text-xs text-muted-foreground">Hasta</Label>
            <Input id="mov-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-40" />
          </div>
        </div>
        {filtered ? <Button variant="ghost" size="sm" onClick={() => { setQuery(""); setType(ALL); setProduct(ALL); setFrom(""); setTo("") }}>Limpiar</Button> : null}
      </div>
      <MovementsTable
        rows={rows}
        pageSize={15}
        emptyTitle="No hay movimientos con estos filtros"
      />
      <p className="mt-2 text-xs text-muted-foreground">
        {rows.length} movimientos · variación neta <span className="tabular font-medium text-foreground">{net > 0 ? `+${net}` : net} u.</span>
      </p>
    </>
  )
}
