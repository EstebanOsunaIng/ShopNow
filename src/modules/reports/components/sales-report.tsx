"use client"

import { useMemo, useState } from "react"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatCard } from "@/components/shared/stat-card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCollection } from "@/stores/demo-store"
import { formatMoney, formatNumber, formatPercent } from "@/lib/format"
import { computeKpis, dailySeries, delta, groupSeries, previousRange } from "../domain/analytics"
import { PeriodFilter, periodFromDays, type PeriodValue } from "./period-filter"
import { GroupedBarChart, TrendChart } from "./charts"
import { ExportButton, ReportsNav } from "./reports-nav"

type Grain = "day" | "week" | "month"

export function SalesReport() {
  const [period, setPeriod] = useState<PeriodValue>(() => periodFromDays("90d"))
  const [grain, setGrain] = useState<Grain>("week")
  const sales = useCollection("sales")
  const returns = useCollection("returns")

  const data = useMemo(() => {
    const daily = dailySeries(sales, period.range)
    const series = grain === "day" ? daily : groupSeries(daily, grain)
    const prev = previousRange(period.range)
    const prevDaily = dailySeries(sales, prev)
    const prevSeries = grain === "day" ? prevDaily : groupSeries(prevDaily, grain)
    // Align previous period by position for the comparison chart
    const comparison = series.map((p, i) => ({ label: p.label, current: p.revenue, previous: prevSeries[i]?.revenue ?? 0 }))
    return { series, comparison, kpis: computeKpis(sales, returns, period.range), prevKpis: computeKpis(sales, returns, prev) }
  }, [sales, returns, period, grain])

  return (
    <>
      <PageHeader title="Reporte de ventas" description="Ventas por día, semana, mes o periodo personalizado." actions={<ExportButton rows={data.series.length} />} />
      <ReportsNav />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={grain} onValueChange={(v) => setGrain(v as Grain)}>
          <TabsList>
            <TabsTrigger value="day">Por día</TabsTrigger>
            <TabsTrigger value="week">Por semana</TabsTrigger>
            <TabsTrigger value="month">Por mes</TabsTrigger>
          </TabsList>
        </Tabs>
        <PeriodFilter value={period} onChange={setPeriod} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ingresos netos" value={formatMoney(data.kpis.revenue)} delta={delta(data.kpis.revenue, data.prevKpis.revenue)} hint="vs. anterior" />
        <StatCard label="Utilidad bruta estimada" value={formatMoney(data.kpis.grossProfit)} delta={delta(data.kpis.grossProfit, data.prevKpis.grossProfit)} hint="vs. anterior" />
        <StatCard label="Transacciones" value={formatNumber(data.kpis.transactions)} delta={delta(data.kpis.transactions, data.prevKpis.transactions)} hint="vs. anterior" />
        <StatCard label="Margen bruto" value={formatPercent(data.kpis.revenue ? data.kpis.grossProfit / data.kpis.revenue : 0)} hint="Utilidad bruta / ingresos" />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="Tendencia" description="Ingresos y utilidad bruta estimada">
          <TrendChart data={data.series} xKey="label" series={[{ key: "revenue", label: "Ingresos", color: "var(--chart-1)" }, { key: "grossProfit", label: "Utilidad bruta", color: "var(--chart-2)" }]} />
        </Section>
        <Section title="Comparación entre periodos" description="Ingresos del periodo actual frente al anterior">
          <GroupedBarChart data={data.comparison} xKey="label" series={[{ key: "current", label: "Periodo actual", color: "var(--chart-1)" }, { key: "previous", label: "Periodo anterior", color: "var(--chart-3)" }]} />
        </Section>
      </div>
      <Section title="Detalle" className="mt-4" flush>
        <div className="max-h-[420px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card"><TableRow><TableHead>{grain === "day" ? "Día" : grain === "week" ? "Semana" : "Mes"}</TableHead><TableHead className="text-right">Transacciones</TableHead><TableHead className="text-right">Ingresos</TableHead><TableHead className="text-right">Ticket promedio</TableHead><TableHead className="text-right">Utilidad bruta</TableHead></TableRow></TableHeader>
            <TableBody>
              {[...data.series].reverse().map((p) => (
                <TableRow key={p.key}>
                  <TableCell>{p.label}</TableCell>
                  <TableCell className="tabular text-right">{p.transactions}</TableCell>
                  <TableCell className="tabular text-right font-medium">{formatMoney(p.revenue)}</TableCell>
                  <TableCell className="tabular text-right">{p.transactions ? formatMoney(Math.round(p.revenue / p.transactions)) : "—"}</TableCell>
                  <TableCell className="tabular text-right text-muted-foreground">{formatMoney(p.grossProfit)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>
    </>
  )
}
