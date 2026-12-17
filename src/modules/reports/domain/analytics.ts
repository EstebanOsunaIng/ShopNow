import type { Category, Product, Sale, SaleReturn } from "@/types/domain"
import { daysAgo } from "@/lib/demo-clock"
import { dayKey } from "@/lib/format"
import { grossProfitOf, unitsOf } from "@/modules/sales/domain/totals"

export type PeriodId = "today" | "7d" | "30d" | "90d" | "custom"

export interface DateRange {
  from: string
  to: string
}

export const PERIODS: { id: Exclude<PeriodId, "custom">; label: string; days: number }[] = [
  { id: "today", label: "Hoy", days: 1 },
  { id: "7d", label: "7 días", days: 7 },
  { id: "30d", label: "30 días", days: 30 },
  { id: "90d", label: "90 días", days: 90 },
]

export function rangeForDays(days: number): DateRange {
  return { from: daysAgo(days - 1, 0, 0), to: daysAgo(0, 23, 59) }
}

/** Range of identical length immediately before `range`. */
export function previousRange(range: DateRange): DateRange {
  const from = new Date(range.from).getTime()
  const to = new Date(range.to).getTime()
  const span = to - from + 60_000
  return { from: new Date(from - span).toISOString(), to: new Date(from - 60_000).toISOString() }
}

/** Revenue-generating sales (voided sales are excluded, returns are subtracted separately). */
export function salesInRange(sales: Sale[], range: DateRange): Sale[] {
  return sales.filter((s) => s.status !== "voided" && s.date >= range.from && s.date <= range.to)
}

export interface Kpis {
  revenue: number
  transactions: number
  averageTicket: number
  grossProfit: number
  units: number
  discounts: number
  refunds: number
}

export function computeKpis(sales: Sale[], returns: SaleReturn[], range: DateRange): Kpis {
  const list = salesInRange(sales, range)
  const refunds = returns.filter((r) => r.date >= range.from && r.date <= range.to).reduce((a, r) => a + r.amount, 0)
  const revenue = list.reduce((acc, s) => acc + s.total, 0) - refunds
  const transactions = list.length
  return {
    revenue,
    transactions,
    averageTicket: transactions ? Math.round(list.reduce((acc, s) => acc + s.total, 0) / transactions) : 0,
    grossProfit: list.reduce((acc, s) => acc + grossProfitOf(s.items), 0),
    units: list.reduce((acc, s) => acc + unitsOf(s.items), 0),
    discounts: list.reduce((acc, s) => acc + s.discount, 0),
    refunds,
  }
}

export function delta(current: number, previous: number): number | null {
  if (previous === 0) return null
  return (current - previous) / previous
}

export interface DailyPoint {
  key: string
  label: string
  revenue: number
  grossProfit: number
  transactions: number
}

const shortDay = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", day: "2-digit", month: "short" })

export function dailySeries(sales: Sale[], range: DateRange): DailyPoint[] {
  const points = new Map<string, DailyPoint>()
  const start = new Date(`${dayKey(range.from)}T12:00:00Z`)
  const end = new Date(`${dayKey(range.to)}T12:00:00Z`)
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10)
    points.set(key, { key, label: shortDay.format(d).replace(".", ""), revenue: 0, grossProfit: 0, transactions: 0 })
  }
  for (const sale of salesInRange(sales, range)) {
    const point = points.get(dayKey(sale.date))
    if (!point) continue
    point.revenue += sale.total
    point.grossProfit += grossProfitOf(sale.items)
    point.transactions += 1
  }
  return [...points.values()]
}

/** Groups a daily series into ISO-like weeks (Mon–Sun) or calendar months. */
export function groupSeries(points: DailyPoint[], by: "week" | "month"): DailyPoint[] {
  const groups = new Map<string, DailyPoint>()
  for (const p of points) {
    const date = new Date(`${p.key}T12:00:00Z`)
    let key: string
    let label: string
    if (by === "month") {
      key = p.key.slice(0, 7)
      label = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "short", year: "2-digit" }).format(date).replace(".", "")
    } else {
      const monday = new Date(date)
      monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
      key = monday.toISOString().slice(0, 10)
      label = `Sem. ${shortDay.format(monday).replace(".", "")}`
    }
    const current = groups.get(key) ?? { key, label, revenue: 0, grossProfit: 0, transactions: 0 }
    current.revenue += p.revenue
    current.grossProfit += p.grossProfit
    current.transactions += p.transactions
    groups.set(key, current)
  }
  return [...groups.values()]
}

export interface ProductRanking {
  productId: string
  name: string
  units: number
  revenue: number
  grossProfit: number
}

export function topProducts(sales: Sale[], range: DateRange, limit = 5): ProductRanking[] {
  const map = new Map<string, ProductRanking>()
  for (const sale of salesInRange(sales, range)) {
    for (const item of sale.items) {
      const row = map.get(item.productId) ?? { productId: item.productId, name: item.productName, units: 0, revenue: 0, grossProfit: 0 }
      const net = item.unitPrice * item.quantity - item.discount
      row.units += item.quantity
      row.revenue += net
      row.grossProfit += net - item.unitCost * item.quantity
      map.set(item.productId, row)
    }
  }
  return [...map.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, limit)
}

export interface CategoryPerformance {
  categoryId: string
  name: string
  revenue: number
  units: number
  grossProfit: number
  share: number
}

export function byCategory(sales: Sale[], products: Product[], categories: Category[], range: DateRange): CategoryPerformance[] {
  const productCategory = new Map(products.map((p) => [p.id, p.categoryId]))
  const rows = new Map<string, CategoryPerformance>(categories.map((c) => [c.id, { categoryId: c.id, name: c.name, revenue: 0, units: 0, grossProfit: 0, share: 0 }]))
  for (const sale of salesInRange(sales, range)) {
    for (const item of sale.items) {
      const row = rows.get(productCategory.get(item.productId) ?? "")
      if (!row) continue
      const net = item.unitPrice * item.quantity - item.discount
      row.revenue += net
      row.units += item.quantity
      row.grossProfit += net - item.unitCost * item.quantity
    }
  }
  const total = [...rows.values()].reduce((a, r) => a + r.revenue, 0)
  return [...rows.values()].map((r) => ({ ...r, share: total ? r.revenue / total : 0 })).sort((a, b) => b.revenue - a.revenue)
}

export function byPaymentMethod(sales: Sale[], range: DateRange) {
  const map = new Map<string, { method: Sale["paymentMethod"]; total: number; count: number }>()
  for (const sale of salesInRange(sales, range)) {
    const row = map.get(sale.paymentMethod) ?? { method: sale.paymentMethod, total: 0, count: 0 }
    row.total += sale.total
    row.count += 1
    map.set(sale.paymentMethod, row)
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}

export function bySeller(sales: Sale[], range: DateRange) {
  const map = new Map<string, { sellerId: string; total: number; count: number }>()
  for (const sale of salesInRange(sales, range)) {
    const row = map.get(sale.sellerId) ?? { sellerId: sale.sellerId, total: 0, count: 0 }
    row.total += sale.total
    row.count += 1
    map.set(sale.sellerId, row)
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}
