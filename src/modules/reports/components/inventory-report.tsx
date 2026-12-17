"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { MOVEMENT_TYPE } from "@/config/labels"
import { formatMoney, formatNumber } from "@/lib/format"
import { stockLevel } from "@/modules/inventory/domain/stock"
import { variantLabel } from "@/modules/products/domain/variants"
import { salesInRange } from "../domain/analytics"
import { PeriodFilter, periodFromDays, type PeriodValue } from "./period-filter"
import { BarList } from "./charts"
import { ExportButton, ReportsNav } from "./reports-nav"
import type { MovementType } from "@/types/domain"

export function InventoryReport() {
  const [period, setPeriod] = useState<PeriodValue>(() => periodFromDays("30d"))
  const variants = useCollection("variants")
  const movements = useCollection("movements")
  const categories = useCollection("categories")
  const products = useCollection("products")
  const sales = useCollection("sales")
  const { productById } = useLookups()

  const data = useMemo(() => {
    const valuation = categories.map((c) => {
      const list = variants.filter((v) => productById.get(v.productId)?.categoryId === c.id)
      return { id: c.id, name: c.name, units: list.reduce((a, v) => a + v.stock, 0), cost: list.reduce((a, v) => a + v.stock * (productById.get(v.productId)?.cost ?? 0), 0) }
    })
    const inRange = movements.filter((m) => m.date >= period.range.from && m.date <= period.range.to)
    const byType = (Object.keys(MOVEMENT_TYPE) as MovementType[]).map((t) => {
      const list = inRange.filter((m) => m.type === t)
      return { type: t, count: list.length, units: list.reduce((a, m) => a + m.quantity, 0) }
    }).filter((r) => r.count > 0)
    const unitsSold = new Map<string, number>()
    for (const s of salesInRange(sales, period.range)) for (const i of s.items) unitsSold.set(i.productId, (unitsSold.get(i.productId) ?? 0) + i.quantity)
    const rotation = products.filter((p) => p.status === "active").map((p) => {
      const stock = variants.filter((v) => v.productId === p.id).reduce((a, v) => a + v.stock, 0)
      const sold = unitsSold.get(p.id) ?? 0
      return { id: p.id, name: p.name, stock, sold, cover: sold ? Math.round((stock / sold) * ((new Date(period.range.to).getTime() - new Date(period.range.from).getTime()) / 86_400_000)) : null }
    }).sort((a, b) => (b.cover ?? 9999) - (a.cover ?? 9999))
    const alerts = variants.filter((v) => stockLevel(v) !== "ok" && productById.get(v.productId)?.status === "active").sort((a, b) => a.stock - b.stock)
    return { valuation, byType, rotation, alerts }
  }, [categories, variants, movements, products, sales, period, productById])

  const totalCost = data.valuation.reduce((a, v) => a + v.cost, 0)

  return (
    <>
      <PageHeader title="Reporte de inventario" description="Valorización, alertas, movimientos y cobertura de existencias." actions={<ExportButton rows={data.rotation.length} />} />
      <ReportsNav />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Inventario a costo" value={formatMoney(totalCost)} />
        <StatCard label="Unidades" value={formatNumber(data.valuation.reduce((a, v) => a + v.units, 0))} />
        <StatCard label="Variantes con alerta" value={String(data.alerts.length)} hint="Stock bajo o agotado" />
        <StatCard label="Agotadas" value={String(data.alerts.filter((v) => v.stock === 0).length)} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Valorización por categoría" description="Costo de las existencias actuales">
          <BarList items={data.valuation.map((v) => ({ id: v.id, label: v.name, value: v.cost, hint: `${v.units} u.` }))} />
        </Section>
        <Section title="Movimientos del periodo" flush>
          <div className="flex justify-end px-4 pt-3"><PeriodFilter value={period} onChange={setPeriod} /></div>
          <Table>
            <TableHeader><TableRow><TableHead>Tipo</TableHead><TableHead className="text-right">Registros</TableHead><TableHead className="text-right">Unidades netas</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.byType.map((r) => (
                <TableRow key={r.type}>
                  <TableCell><StatusBadge tone={MOVEMENT_TYPE[r.type].tone}>{MOVEMENT_TYPE[r.type].label}</StatusBadge></TableCell>
                  <TableCell className="tabular text-right">{r.count}</TableCell>
                  <TableCell className="tabular text-right font-medium">{r.units > 0 ? `+${r.units}` : r.units}</TableCell>
                </TableRow>
              ))}
              {data.byType.length === 0 ? <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">Sin movimientos en el periodo</TableCell></TableRow> : null}
            </TableBody>
          </Table>
        </Section>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Cobertura de inventario" description="Días que duraría el stock al ritmo de venta del periodo" flush>
          <div className="max-h-96 overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card"><TableRow><TableHead>Producto</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Vendidas</TableHead><TableHead className="text-right">Cobertura</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.rotation.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell><Link href={`/products/${r.id}`} className="hover:underline">{r.name}</Link></TableCell>
                    <TableCell className="tabular text-right">{r.stock}</TableCell>
                    <TableCell className="tabular text-right">{r.sold}</TableCell>
                    <TableCell className="tabular text-right">{r.cover === null ? <span className="text-warning">Sin ventas</span> : `${r.cover} días`}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Section>
        <Section title="Alertas de existencias" flush>
          <div className="max-h-96 overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card"><TableRow><TableHead>Variante</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Mínimo</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.alerts.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell><p>{productById.get(v.productId)?.name}</p><p className="text-xs text-muted-foreground">{variantLabel(v)}</p></TableCell>
                    <TableCell className="tabular text-right">{v.stock}</TableCell>
                    <TableCell className="tabular text-right text-muted-foreground">{v.minStock}</TableCell>
                    <TableCell><StatusBadge tone={v.stock === 0 ? "danger" : "warning"}>{v.stock === 0 ? "Agotado" : "Stock bajo"}</StatusBadge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Section>
      </div>
    </>
  )
}
