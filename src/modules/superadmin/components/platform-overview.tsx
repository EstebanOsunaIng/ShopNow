"use client"

import { useMemo } from "react"
import Link from "next/link"
import { AlertTriangle, Banknote, ShoppingBag, Store, TrendingUp } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { Section } from "@/components/shared/section"
import { StatusBadge } from "@/components/shared/status-badge"
import { StoreMonogram } from "@/components/shared/brand"
import { isBackendEnabled } from "@/lib/supabase/config"
import { DemoNotice } from "@/components/shared/demo-notice"
import { BarList, TrendChart } from "@/modules/reports/components/charts"
import { STORE_STATUS, SUBSCRIPTION_STATUS } from "@/config/labels"
import { formatMoney, formatMoneyCompact, formatNumber, formatShortDate } from "@/lib/format"
import { useCollection } from "@/stores/demo-store"
import { computePlatformKpis, daysUntil, mrrHistory, storesByPlan } from "../domain/metrics"

export function PlatformOverview() {
  const stores = useCollection("stores")
  const plans = useCollection("plans")
  const subscriptions = useCollection("subscriptions")

  const kpis = useMemo(() => computePlatformKpis(stores, subscriptions), [stores, subscriptions])
  const history = useMemo(() => mrrHistory(subscriptions), [subscriptions])
  const byPlan = useMemo(() => storesByPlan(stores, plans), [stores, plans])
  const gmvByStore = useMemo(
    () =>
      [...stores]
        .sort((a, b) => b.metrics.monthlyGMV - a.metrics.monthlyGMV)
        .map((s) => ({ id: s.id, label: <Link href={`/superadmin/stores/${s.id}`} className="hover:underline">{s.name}</Link>, value: s.metrics.monthlyGMV, hint: `${formatNumber(s.metrics.orders30d)} pedidos` })),
    [stores],
  )

  const attention = useMemo(() => {
    const items: { id: string; storeId: string; title: string; detail: string; tone: "warning" | "danger" | "info" }[] = []
    for (const sub of subscriptions) {
      const store = stores.find((s) => s.id === sub.storeId)
      if (!store) continue
      if (sub.status === "past_due") items.push({ id: sub.id, storeId: store.id, title: store.name, detail: `Pago vencido desde el ${formatShortDate(sub.currentPeriodEnd)}`, tone: "warning" })
      if (sub.status === "trialing") items.push({ id: sub.id, storeId: store.id, title: store.name, detail: `La prueba termina en ${daysUntil(sub.currentPeriodEnd)} días`, tone: "info" })
    }
    for (const store of stores.filter((s) => s.status === "suspended")) items.push({ id: store.id, storeId: store.id, title: store.name, detail: "Tienda suspendida: su catálogo público no está disponible", tone: "danger" })
    return items
  }, [stores, subscriptions])

  return (
    <div className="space-y-6">
      <PageHeader title="Resumen de la plataforma" description={isBackendEnabled ? "Indicadores agregados de todas las tiendas." : "Indicadores agregados de todas las tiendas. Los datos son simulados."} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tiendas activas" value={`${kpis.activeStores} de ${kpis.totalStores}`} icon={Store} hint={`${kpis.trialStores} en prueba · ${kpis.suspendedStores} suspendida${kpis.suspendedStores === 1 ? "" : "s"}`} />
        <StatCard label="Ingreso recurrente mensual (MRR)" value={formatMoney(kpis.mrr)} icon={TrendingUp} hint="Suscripciones activas y con pago vencido" />
        <StatCard label="Ventas procesadas (30 días)" value={formatMoneyCompact(kpis.gmv30d)} icon={Banknote} hint="Ventas de las tiendas, no ingreso de la plataforma" />
        <StatCard label="Pedidos y ventas (30 días)" value={formatNumber(kpis.orders30d)} icon={ShoppingBag} hint="Suma de todas las tiendas" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section title="Ingreso recurrente mensual" description="MRR al cierre de cada mes, calculado a partir de las suscripciones.">
          <TrendChart data={history} xKey="month" series={[{ key: "mrr", label: "MRR", color: "var(--chart-1)" }]} height={240} />
        </Section>
        <Section title="Requiere atención" description="Pagos, pruebas y suspensiones." bodyClassName="p-0" flush>
          {attention.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">No hay alertas.</p>
          ) : (
            <ul className="divide-y">
              {attention.map((item) => (
                <li key={item.id}>
                  <Link href={`/superadmin/stores/${item.storeId}`} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/50">
                    <AlertTriangle className={item.tone === "danger" ? "mt-0.5 size-4 text-danger" : item.tone === "warning" ? "mt-0.5 size-4 text-warning" : "mt-0.5 size-4 text-info"} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{item.title}</span>
                      <span className="block text-xs text-muted-foreground">{item.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title="Ventas procesadas por tienda" description="Últimos 30 días, agregado por tienda.">
          <BarList items={gmvByStore} />
        </Section>
        <Section title="Tiendas por plan">
          <ul className="space-y-3">
            {byPlan.map(({ plan, count }) => (
              <li key={plan.id} className="flex items-center justify-between gap-3 rounded-md border px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Plan {plan.name}</p>
                  <p className="text-xs text-muted-foreground">{formatMoney(plan.priceMonthly)} / mes</p>
                </div>
                <p className="tabular text-2xl font-semibold">{count}</p>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section title="Tiendas recientes" action={<Link href="/superadmin/stores" className="text-sm font-medium text-highlight hover:underline">Ver todas</Link>} bodyClassName="p-0" flush>
        <ul className="divide-y">
          {[...stores].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4).map((s) => {
            const sub = subscriptions.find((x) => x.storeId === s.id)
            return (
              <li key={s.id}>
                <Link href={`/superadmin/stores/${s.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-muted/50">
                  <StoreMonogram name={s.name} color={s.brandColor} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{s.name}</span>
                    <span className="block text-xs text-muted-foreground">{s.city} · creada el {formatShortDate(s.createdAt)}</span>
                  </span>
                  <StatusBadge tone={STORE_STATUS[s.status].tone}>{STORE_STATUS[s.status].label}</StatusBadge>
                  {sub ? <StatusBadge tone={SUBSCRIPTION_STATUS[sub.status].tone} dot={false}>{SUBSCRIPTION_STATUS[sub.status].label}</StatusBadge> : null}
                </Link>
              </li>
            )
          })}
        </ul>
      </Section>
      {isBackendEnabled ? null : <DemoNotice>Las métricas de las tiendas distintas a Casa Olivo son valores de ejemplo fijos.</DemoNotice>}
    </div>
  )
}
