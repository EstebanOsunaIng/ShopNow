"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { AlertTriangle, ArrowRight, Info, Receipt, ShoppingBag, TrendingUp, Wallet, Warehouse } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { GarmentArt } from "@/components/shared/garment-art"
import { EmptyState } from "@/components/shared/empty-state"
import { PeriodFilter, periodFromDays, type PeriodValue } from "@/modules/reports/components/period-filter"
import { BarList, TrendChart } from "@/modules/reports/components/charts"
import { computeKpis, dailySeries, delta, previousRange, topProducts } from "@/modules/reports/domain/analytics"
import { stockLevel } from "@/modules/inventory/domain/stock"
import { variantLabel, productPhoto } from "@/modules/products/domain/variants"
import { ShareStoreButton } from "@/modules/storefront/components/share-store-link"
import { ActivityFeed } from "./activity-feed"
import { useCollection, useCurrentUser } from "@/stores/demo-store"
import { ORDER_STATUS } from "@/config/labels"
import { formatMoney, formatNumber, formatRelative, formatPercent } from "@/lib/format"
import { DEMO_NOW } from "@/lib/demo-clock"

export function DashboardView() {
  const [period, setPeriod] = useState<PeriodValue>(() => periodFromDays("30d"))
  const sales = useCollection("sales")
  const returns = useCollection("returns")
  const products = useCollection("products")
  const variants = useCollection("variants")
  const orders = useCollection("orders")
  const activity = useCollection("activity")
  const user = useCurrentUser()
  const store = useCollection("stores")[0]
  const storeName = store?.name ?? "tu tienda"

  const data = useMemo(() => {
    const today = periodFromDays("today").range
    const prev = previousRange(period.range)
    const kpis = computeKpis(sales, returns, period.range)
    const prevKpis = computeKpis(sales, returns, prev)
    const todayKpis = computeKpis(sales, returns, today)
    const productById = new Map(products.map((p) => [p.id, p]))
    const lowStock = variants
      .filter((v) => stockLevel(v) !== "ok" && productById.get(v.productId)?.status === "active")
      .sort((a, b) => a.stock - b.stock)
    const inventoryValue = variants.reduce((acc, v) => acc + v.stock * (productById.get(v.productId)?.cost ?? 0), 0)
    return {
      kpis,
      prevKpis,
      todayKpis,
      series: dailySeries(sales, period.range),
      top: topProducts(sales, period.range, 5),
      lowStock,
      inventoryValue,
      productById,
      pendingOrders: orders.filter((o) => ["pending", "confirmed", "preparing", "ready"].includes(o.status)),
    }
  }, [period, sales, returns, products, variants, orders])

  const { kpis, prevKpis, todayKpis } = data
  const margin = kpis.revenue > 0 ? kpis.grossProfit / kpis.revenue : 0

  return (
    <>
      <PageHeader
        title={`Hola, ${user.name.split(" ")[0]}`}
        description={`Así va ${storeName}. Las cifras comparan el periodo elegido con el periodo anterior de igual duración.`}
        actions={
          <>
            {store ? <ShareStoreButton slug={store.slug} storeName={store.name} /> : null}
            <PeriodFilter value={period} onChange={setPeriod} />
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border bg-card px-4 py-3 text-sm shadow-xs">
        <span className="font-medium">Hoy</span>
        <span className="text-muted-foreground">Ventas <span className="tabular font-medium text-foreground">{formatMoney(todayKpis.revenue)}</span></span>
        <span className="text-muted-foreground">Transacciones <span className="tabular font-medium text-foreground">{todayKpis.transactions}</span></span>
        <span className="text-muted-foreground">Unidades <span className="tabular font-medium text-foreground">{todayKpis.units}</span></span>
        <Link href="/cash-register" className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-highlight hover:underline">
          Ver caja del día <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ingresos por ventas" value={formatMoney(kpis.revenue)} icon={Receipt} delta={delta(kpis.revenue, prevKpis.revenue)} hint="vs. periodo anterior" />
        <StatCard label="Transacciones" value={formatNumber(kpis.transactions)} icon={ShoppingBag} delta={delta(kpis.transactions, prevKpis.transactions)} hint={`${formatNumber(kpis.units)} unidades`} />
        <StatCard label="Ticket promedio" value={formatMoney(kpis.averageTicket)} icon={Wallet} delta={delta(kpis.averageTicket, prevKpis.averageTicket)} hint="vs. periodo anterior" />
        <div className="rounded-lg border border-dashed bg-muted/30 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              Utilidad bruta estimada
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" aria-label="Qué es la utilidad bruta" className="rounded text-muted-foreground hover:text-foreground"><Info className="size-3.5" /></button>
                </TooltipTrigger>
                <TooltipContent className="max-w-60">Ingresos netos de descuentos menos el costo de la mercancía vendida. No descuenta gastos operativos ni es flujo de caja.</TooltipContent>
              </Tooltip>
            </p>
            <TrendingUp className="size-4 text-muted-foreground" aria-hidden />
          </div>
          <p className="tabular mt-2 text-2xl font-semibold tracking-tight">{formatMoney(kpis.grossProfit)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Margen bruto {formatPercent(margin)} · no es ganancia neta</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Section title="Ventas por fecha" description="Ingresos y utilidad bruta estimada por día" className="xl:col-span-2">
          <TrendChart
            data={data.series}
            xKey="label"
            series={[
              { key: "revenue", label: "Ingresos", color: "var(--chart-1)" },
              { key: "grossProfit", label: "Utilidad bruta", color: "var(--chart-2)" },
            ]}
          />
        </Section>
        <Section title="Más vendidos" description="Por unidades en el periodo" action={<Button asChild variant="ghost" size="sm"><Link href="/reports/products">Ver todo</Link></Button>}>
          {data.top.length === 0 ? (
            <EmptyState title="Sin ventas en el periodo" />
          ) : (
            <BarList
              items={data.top.map((p) => ({ id: p.productId, label: <Link href={`/products/${p.productId}`} className="hover:underline">{p.name}</Link>, value: p.units, hint: formatMoney(p.revenue) }))}
              format={(v) => `${v} u.`}
            />
          )}
        </Section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Section
          title="Alertas de inventario"
          description={`${data.lowStock.length} variantes con stock bajo o agotado`}
          action={<Button asChild variant="ghost" size="sm"><Link href="/inventory">Inventario</Link></Button>}
          flush
        >
          <ul className="divide-y">
            {data.lowStock.slice(0, 6).map((v) => {
              const product = data.productById.get(v.productId)!
              const level = stockLevel(v)
              return (
                <li key={v.id} className="flex items-center gap-3 px-4 py-2.5">
                  <GarmentArt glyph={product.glyph} tone={v.colorHex} src={productPhoto(product)} className="size-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{variantLabel(v)}</p>
                  </div>
                  <StatusBadge tone={level === "out" ? "danger" : "warning"}>{level === "out" ? "Agotado" : `${v.stock} u.`}</StatusBadge>
                </li>
              )
            })}
          </ul>
          <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Warehouse className="size-3.5" aria-hidden /> Inventario valorizado a costo</span>
            <span className="tabular font-medium text-foreground">{formatMoney(data.inventoryValue)}</span>
          </div>
        </Section>

        <Section title="Pedidos en curso" description="Desde la tienda virtual" action={<Button asChild variant="ghost" size="sm"><Link href="/orders">Pedidos</Link></Button>} flush>
          {data.pendingOrders.length === 0 ? (
            <EmptyState title="No hay pedidos en curso" />
          ) : (
            <ul className="divide-y">
              {data.pendingOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{o.number}</p>
                      <p className="text-xs text-muted-foreground">{formatRelative(o.date, DEMO_NOW)} · {formatMoney(o.total)}</p>
                    </div>
                    <StatusBadge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</StatusBadge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {data.pendingOrders.some((o) => o.status === "pending") ? (
            <p className="flex items-center gap-1.5 border-t px-4 py-2.5 text-xs text-warning">
              <AlertTriangle className="size-3.5" aria-hidden /> Hay pedidos esperando confirmación
            </p>
          ) : null}
        </Section>

        <Section title="Actividad reciente" action={<Button asChild variant="ghost" size="sm"><Link href="/dashboard/activity">Ver todo</Link></Button>} flush>
          <ActivityFeed events={activity.slice(0, 6)} compact />
        </Section>
      </div>
    </>
  )
}
