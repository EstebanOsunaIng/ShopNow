"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Eye, MoreHorizontal, Pencil, Plus, Power } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { GarmentArt } from "@/components/shared/garment-art"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { matches } from "@/lib/search"
import { formatMoney } from "@/lib/format"
import { PRODUCT_STATUS } from "@/config/labels"
import { productStock, productStockLevel, STOCK_LEVEL_LABEL, type StockLevel } from "@/modules/inventory/domain/stock"
import type { Product } from "@/types/domain"
import { productPhoto } from "@/modules/products/domain/variants"

const LEVEL_TONE = { ok: "success", low: "warning", out: "danger" } as const

export function ProductsList() {
  const products = useCollection("products")
  const variants = useCollection("variants")
  const categories = useCollection("categories")
  const { categoryById, variantsByProduct } = useLookups()
  const { run } = useAction()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState(ALL)
  const [status, setStatus] = useState(ALL)
  const [level, setLevel] = useState(ALL)

  const rows = useMemo(
    () =>
      products.filter((p) => {
        const productVariants = variantsByProduct.get(p.id) ?? []
        return (
          (category === ALL || p.categoryId === category) &&
          (status === ALL || p.status === status) &&
          (level === ALL || productStockLevel(p.id, variants) === level) &&
          matches(query, p.name, p.sku, ...productVariants.map((v) => `${v.sku} ${v.barcode}`))
        )
      }),
    [products, variants, variantsByProduct, category, status, level, query],
  )

  const columns: Column<Product>[] = [
    {
      id: "name",
      header: "Producto",
      sortValue: (p) => p.name,
      cell: (p) => (
        <div className="flex items-center gap-3">
          <GarmentArt glyph={p.glyph} tone={p.images[0]?.tone ?? "#ddd"} src={productPhoto(p)} className="size-10 shrink-0" />
          <div className="min-w-0">
            <Link href={`/products/${p.id}`} className="block truncate font-medium hover:underline">{p.name}</Link>
            <span className="font-mono text-xs text-muted-foreground">{p.sku}</span>
          </div>
        </div>
      ),
    },
    { id: "category", header: "Categoría", hideOnMobile: true, sortValue: (p) => categoryById.get(p.categoryId)?.name ?? "", cell: (p) => <span className="text-muted-foreground">{categoryById.get(p.categoryId)?.name}</span> },
    {
      id: "variants",
      header: "Variantes",
      hideOnMobile: true,
      cell: (p) => {
        const list = variantsByProduct.get(p.id) ?? []
        const colors = [...new Map(list.map((v) => [v.color, v.colorHex])).entries()]
        return (
          <div className="flex items-center gap-2">
            <div className="flex -space-x-1">
              {colors.map(([name, hex]) => (
                <span key={name} title={name} className="size-3.5 rounded-full ring-2 ring-card" style={{ backgroundColor: hex }} />
              ))}
            </div>
            <span className="text-xs text-muted-foreground">{list.length} var.</span>
          </div>
        )
      },
    },
    {
      id: "stock",
      header: "Existencias",
      align: "right",
      sortValue: (p) => productStock(p.id, variants),
      cell: (p) => {
        const lvl: StockLevel = productStockLevel(p.id, variants)
        return (
          <div className="flex items-center justify-end gap-2">
            <span className="tabular">{productStock(p.id, variants)}</span>
            {lvl !== "ok" ? <StatusBadge tone={LEVEL_TONE[lvl]} dot={false}>{lvl === "out" ? "Agotado" : "Bajo"}</StatusBadge> : null}
          </div>
        )
      },
    },
    { id: "price", header: "Precio", align: "right", sortValue: (p) => p.price, cell: (p) => formatMoney(p.price) },
    { id: "status", header: "Estado", hideOnMobile: true, sortValue: (p) => p.status, cell: (p) => <StatusBadge tone={PRODUCT_STATUS[p.status].tone}>{PRODUCT_STATUS[p.status].label}</StatusBadge> },
    {
      id: "actions",
      header: <span className="sr-only">Acciones</span>,
      align: "right",
      className: "w-10",
      cell: (p) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Acciones para ${p.name}`}><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild><Link href={`/products/${p.id}`}><Eye /> Ver detalle</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link href={`/products/${p.id}/edit`}><Pencil /> Editar</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() =>
                run(() => services.products.setStatus(p.id, p.status === "active" ? "inactive" : "active"), `${p.name} ${p.status === "active" ? "desactivado" : "activado"}`)
              }
            >
              <Power /> {p.status === "active" ? "Desactivar" : "Activar"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  const hasFilters = query || category !== ALL || status !== ALL || level !== ALL

  return (
    <>
      <PageHeader
        title="Productos"
        description={`${products.length} productos · ${variants.length} variantes por talla y color`}
        actions={
          <Button asChild>
            <Link href="/products/new"><Plus /> Nuevo producto</Link>
          </Button>
        }
      />
      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        <SearchInput value={query} onChange={setQuery} placeholder="Nombre, SKU o código de barras" className="lg:w-80" />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <FilterSelect label="Categoría" value={category} onChange={setCategory} allLabel="Todas las categorías" options={categories.map((c) => ({ value: c.id, label: c.name }))} />
          <FilterSelect label="Estado" value={status} onChange={setStatus} allLabel="Todos los estados" options={[{ value: "active", label: "Activos" }, { value: "inactive", label: "Inactivos" }]} />
          <FilterSelect label="Existencias" value={level} onChange={setLevel} allLabel="Todo el stock" options={(["ok", "low", "out"] as StockLevel[]).map((l) => ({ value: l, label: l === "ok" ? "Stock suficiente" : STOCK_LEVEL_LABEL[l] }))} />
        </div>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={() => { setQuery(""); setCategory(ALL); setStatus(ALL); setLevel(ALL) }}>
            Limpiar filtros
          </Button>
        ) : null}
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(p) => p.id}
        rowHref={(p) => `/products/${p.id}`}
        initialSort={{ id: "name", desc: false }}
        emptyTitle="No encontramos productos"
        emptyAction={<Button variant="outline" size="sm" asChild><Link href="/products/new">Crear producto</Link></Button>}
      />
    </>
  )
}
