"use client"

import { useMemo, useState } from "react"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { PAYMENT_METHOD } from "@/config/labels"
import { formatMoney, formatNumber, formatPercent } from "@/lib/format"
import { byCategory, byPaymentMethod, bySeller, computeKpis, delta, previousRange, type Kpis } from "../domain/analytics"
import { PeriodFilter, periodFromDays, type PeriodValue } from "./period-filter"
import { BarList } from "./charts"
import { ExportButton, ReportsNav } from "./reports-nav"
import { cn } from "@/lib/utils"

const METRICS: { key: keyof Kpis; label: string; money: boolean; help?: string }[] = [
  { key: "revenue", label: "Ingresos netos", money: true, help: "Ventas − devoluciones" },
  { key: "grossProfit", label: "Utilidad bruta estimada", money: true, help: "Ingresos − costo de mercancía" },
  { key: "transactions", label: "Transacciones", money: false },
  { key: "averageTicket", label: "Ticket promedio", money: true },
  { key: "units", label: "Unidades vendidas", money: false },
  { key: "discounts", label: "Descuentos", money: true },
]

export function ReportsOverview() {
  const [period, setPeriod] = useState<PeriodValue>(() => periodFromDays("30d"))
  const sales = useCollection("sales")
  const returns = useCollection("returns")
  const products = useCollection("products")
  const categories = useCollection("categories")
  const { userById } = useLookups()

  const data = useMemo(() => {
    const prev = previousRange(period.range)
    return {
      current: computeKpis(sales, returns, period.range),
      previous: computeKpis(sales, returns, prev),
      payments: byPaymentMethod(sales, period.range),
      categories: byCategory(sales, products, categories, period.range),
      sellers: bySeller(sales, period.range),
    }
  }, [period, sales, returns, products, categories])

  return (
    <>
      <PageHeader title="Reportes" description="Cifras calculadas a partir de las ventas registradas. Ingresos, utilidad bruta y flujo de caja se presentan por separado." actions={<ExportButton rows={METRICS.length} />} />
      <ReportsNav />
      <div className="mb-4 flex justify-end"><PeriodFilter value={period} onChange={setPeriod} /></div>
      <Section title="Comparación con el periodo anterior" description="Mismo número de días, inmediatamente antes" flush>
        <Table>
          <TableHeader><TableRow><TableHead>Indicador</TableHead><TableHead className="text-right">Periodo actual</TableHead><TableHead className="text-right">Periodo anterior</TableHead><TableHead className="text-right">Variación</TableHead></TableRow></TableHeader>
          <TableBody>
            {METRICS.map((m) => {
              const d = delta(data.current[m.key], data.previous[m.key])
              const fmt = (v: number) => (m.money ? formatMoney(v) : formatNumber(v))
              return (
                <TableRow key={m.key}>
                  <TableCell><p className="font-medium">{m.label}</p>{m.help ? <p className="text-xs text-muted-foreground">{m.help}</p> : null}</TableCell>
                  <TableCell className="tabular text-right font-medium">{fmt(data.current[m.key])}</TableCell>
                  <TableCell className="tabular text-right text-muted-foreground">{fmt(data.previous[m.key])}</TableCell>
                  <TableCell className={cn("tabular text-right", d === null ? "text-muted-foreground" : d >= 0 ? "text-success" : "text-danger")}>{d === null ? "—" : `${d >= 0 ? "+" : "−"}${formatPercent(Math.abs(d))}`}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Section>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Section title="Métodos de pago" description="Total cobrado por método">
          <BarList items={data.payments.map((p) => ({ id: p.method, label: PAYMENT_METHOD[p.method].label, value: p.total, hint: `${p.count} ventas` }))} />
        </Section>
        <Section title="Rendimiento por categoría" description="Ingresos netos de descuentos">
          <BarList color="var(--chart-3)" items={data.categories.map((c) => ({ id: c.categoryId, label: c.name, value: c.revenue, hint: formatPercent(c.share) }))} />
        </Section>
        <Section title="Desempeño por vendedor">
          <BarList color="var(--chart-2)" items={data.sellers.map((s) => ({ id: s.sellerId, label: userById.get(s.sellerId)?.name ?? s.sellerId, value: s.total, hint: `${s.count} ventas` }))} />
        </Section>
      </div>
    </>
  )
}
