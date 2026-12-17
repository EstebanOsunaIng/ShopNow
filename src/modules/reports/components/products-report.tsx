"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { DataTable, type Column } from "@/components/shared/data-table"
import { GarmentArt } from "@/components/shared/garment-art"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { formatMoney, formatPercent } from "@/lib/format"
import { byCategory, topProducts, type ProductRanking } from "../domain/analytics"
import { PeriodFilter, periodFromDays, type PeriodValue } from "./period-filter"
import { BarList } from "./charts"
import { ExportButton, ReportsNav } from "./reports-nav"
import { productPhoto } from "@/modules/products/domain/variants"

export function ProductsReport() {
  const [period, setPeriod] = useState<PeriodValue>(() => periodFromDays("30d"))
  const sales = useCollection("sales")
  const products = useCollection("products")
  const categories = useCollection("categories")
  const { productById } = useLookups()

  const data = useMemo(() => {
    const ranking = topProducts(sales, period.range, 100)
    const sold = new Set(ranking.map((r) => r.productId))
    return {
      ranking,
      categories: byCategory(sales, products, categories, period.range),
      unsold: products.filter((p) => p.status === "active" && !sold.has(p.id)),
    }
  }, [sales, products, categories, period])

  const columns: Column<ProductRanking>[] = [
    { id: "rank", header: "#", cell: (r) => <span className="text-muted-foreground">{data.ranking.indexOf(r) + 1}</span>, className: "w-10" },
    {
      id: "name",
      header: "Producto",
      sortValue: (r) => r.name,
      cell: (r) => {
        const p = productById.get(r.productId)
        return (
          <div className="flex items-center gap-3">
            {p ? <GarmentArt glyph={p.glyph} tone={p.images[0].tone} src={productPhoto(p)} className="size-8 shrink-0" /> : null}
            <Link href={`/products/${r.productId}`} className="font-medium hover:underline">{r.name}</Link>
          </div>
        )
      },
    },
    { id: "units", header: "Unidades", align: "right", sortValue: (r) => r.units, cell: (r) => r.units },
    { id: "revenue", header: "Ingresos", align: "right", sortValue: (r) => r.revenue, cell: (r) => formatMoney(r.revenue) },
    { id: "profit", header: "Utilidad bruta", align: "right", hideOnMobile: true, sortValue: (r) => r.grossProfit, cell: (r) => formatMoney(r.grossProfit) },
    { id: "margin", header: "Margen", align: "right", hideOnMobile: true, sortValue: (r) => (r.revenue ? r.grossProfit / r.revenue : 0), cell: (r) => formatPercent(r.revenue ? r.grossProfit / r.revenue : 0) },
  ]

  return (
    <>
      <PageHeader title="Productos y categorías" description="Productos más vendidos, rendimiento por categoría y referencias sin movimiento." actions={<ExportButton rows={data.ranking.length} />} />
      <ReportsNav />
      <div className="mb-4 flex justify-end"><PeriodFilter value={period} onChange={setPeriod} /></div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <DataTable rows={data.ranking} columns={columns} getRowId={(r) => r.productId} initialSort={{ id: "units", desc: true }} emptyTitle="Sin ventas en el periodo" />
        </div>
        <div className="space-y-4">
          <Section title="Rendimiento por categoría" description="Participación en ingresos">
            <BarList items={data.categories.map((c) => ({ id: c.categoryId, label: c.name, value: c.revenue, hint: formatPercent(c.share) }))} />
          </Section>
          <Section title="Sin ventas en el periodo" description="Productos activos que no se vendieron">
            {data.unsold.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todos los productos activos tuvieron ventas.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.unsold.map((p) => <li key={p.id}><Link href={`/products/${p.id}`} className="hover:underline">{p.name}</Link></li>)}
              </ul>
            )}
          </Section>
        </div>
      </div>
    </>
  )
}
