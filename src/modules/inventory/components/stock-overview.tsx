"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowDownToLine, ArrowUpFromLine, Boxes, CircleAlert, PackageX, Scale, Shirt } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { GarmentArt } from "@/components/shared/garment-art"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { matches } from "@/lib/search"
import { formatMoney, formatNumber } from "@/lib/format"
import { availableStock, stockLevel, STOCK_LEVEL_LABEL, type StockLevel } from "../domain/stock"
import { SIZE_ORDER, variantLabel, productPhoto } from "@/modules/products/domain/variants"
import { InventoryTabs } from "./inventory-tabs"
import type { Variant } from "@/types/domain"

const LEVEL_TONE = { ok: "success", low: "warning", out: "danger" } as const

export function StockOverview() {
  const variants = useCollection("variants")
  const categories = useCollection("categories")
  const { productById, categoryById, reserved } = useLookups()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState(ALL)
  const [level, setLevel] = useState(ALL)
  const [size, setSize] = useState(ALL)

  const stats = useMemo(() => {
    const units = variants.reduce((a, v) => a + v.stock, 0)
    const value = variants.reduce((a, v) => a + v.stock * (productById.get(v.productId)?.cost ?? 0), 0)
    const retail = variants.reduce((a, v) => a + v.stock * (productById.get(v.productId)?.price ?? 0), 0)
    return {
      units,
      value,
      retail,
      low: variants.filter((v) => stockLevel(v) === "low").length,
      out: variants.filter((v) => stockLevel(v) === "out").length,
    }
  }, [variants, productById])

  const rows = useMemo(
    () =>
      variants.filter((v) => {
        const p = productById.get(v.productId)
        return (
          p &&
          (category === ALL || p.categoryId === category) &&
          (level === ALL || stockLevel(v) === level) &&
          (size === ALL || v.size === size) &&
          matches(query, p.name, v.sku, v.barcode, v.color)
        )
      }),
    [variants, productById, category, level, size, query],
  )

  const sizes = useMemo(() => [...new Set(variants.map((v) => v.size))].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b)), [variants])

  const columns: Column<Variant>[] = [
    {
      id: "product",
      header: "Producto / variante",
      sortValue: (v) => `${productById.get(v.productId)?.name} ${v.color} ${SIZE_ORDER.indexOf(v.size)}`,
      cell: (v) => {
        const p = productById.get(v.productId)!
        return (
          <div className="flex items-center gap-3">
            <GarmentArt glyph={p.glyph} tone={v.colorHex} src={productPhoto(p)} className="size-9 shrink-0" />
            <div className="min-w-0">
              <Link href={`/products/${p.id}`} className="block truncate font-medium hover:underline">{p.name}</Link>
              <span className="text-xs text-muted-foreground">{variantLabel(v)}{p.status === "inactive" ? " · inactivo" : ""}</span>
            </div>
          </div>
        )
      },
    },
    { id: "sku", header: "SKU", hideOnMobile: true, sortValue: (v) => v.sku, cell: (v) => <span className="font-mono text-xs">{v.sku}</span> },
    { id: "category", header: "Categoría", hideOnMobile: true, cell: (v) => <span className="text-muted-foreground">{categoryById.get(productById.get(v.productId)?.categoryId ?? "")?.name}</span> },
    { id: "stock", header: "Stock", align: "right", sortValue: (v) => v.stock, cell: (v) => <span className="font-medium">{v.stock}</span> },
    { id: "reserved", header: "Reservado", align: "right", hideOnMobile: true, sortValue: (v) => reserved.get(v.id) ?? 0, cell: (v) => <span className="text-muted-foreground">{reserved.get(v.id) ?? 0}</span> },
    { id: "available", header: "Disponible", align: "right", sortValue: (v) => availableStock(v, reserved), cell: (v) => availableStock(v, reserved) },
    { id: "min", header: "Mínimo", align: "right", hideOnMobile: true, cell: (v) => <span className="text-muted-foreground">{v.minStock}</span> },
    { id: "level", header: "Estado", sortValue: (v) => ["out", "low", "ok"].indexOf(stockLevel(v)), cell: (v) => <StatusBadge tone={LEVEL_TONE[stockLevel(v)]}>{STOCK_LEVEL_LABEL[stockLevel(v)]}</StatusBadge> },
  ]

  return (
    <>
      <PageHeader
        title="Inventario"
        description="Existencias por variante. Todo cambio de stock queda registrado como movimiento."
        actions={
          <>
            <Button variant="outline" asChild><Link href="/inventory/exits"><ArrowUpFromLine /> Registrar salida</Link></Button>
            <Button variant="outline" asChild><Link href="/inventory/entries"><ArrowDownToLine /> Registrar entrada</Link></Button>
            <Button asChild><Link href="/inventory/intake"><Shirt /> Ingresar prendas</Link></Button>
          </>
        }
      />
      <InventoryTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Unidades en inventario" value={formatNumber(stats.units)} icon={Boxes} hint={`${variants.length} variantes`} />
        <StatCard label="Valorizado a costo" value={formatMoney(stats.value)} icon={Scale} hint={`${formatMoney(stats.retail)} a precio de venta`} />
        <button type="button" onClick={() => setLevel("low")} className="text-left"><StatCard label="Stock bajo" value={String(stats.low)} icon={CircleAlert} hint="En o por debajo del mínimo" className="h-full transition-colors hover:border-warning/50" /></button>
        <button type="button" onClick={() => setLevel("out")} className="text-left"><StatCard label="Agotados" value={String(stats.out)} icon={PackageX} hint="Sin unidades" className="h-full transition-colors hover:border-danger/50" /></button>
      </div>
      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        <SearchInput value={query} onChange={setQuery} placeholder="Producto, SKU, código o color" className="lg:w-80" />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <FilterSelect label="Categoría" value={category} onChange={setCategory} allLabel="Todas las categorías" options={categories.map((c) => ({ value: c.id, label: c.name }))} />
          <FilterSelect label="Talla" value={size} onChange={setSize} allLabel="Todas las tallas" options={sizes.map((s) => ({ value: s, label: s }))} className="sm:w-36" />
          <FilterSelect label="Nivel de stock" value={level} onChange={setLevel} allLabel="Todos los niveles" options={(["ok", "low", "out"] as StockLevel[]).map((l) => ({ value: l, label: STOCK_LEVEL_LABEL[l] }))} />
        </div>
      </div>
      <DataTable rows={rows} columns={columns} getRowId={(v) => v.id} initialSort={{ id: "level", desc: false }} pageSize={12} />
    </>
  )
}
