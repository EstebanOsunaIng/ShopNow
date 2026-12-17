"use client"

import { useMemo, useState } from "react"
import { Check } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DataTable, type Column } from "@/components/shared/data-table"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { StatusBadge } from "@/components/shared/status-badge"
import { StoreMonogram } from "@/components/shared/brand"
import { StatCard } from "@/components/shared/stat-card"
import { SUBSCRIPTION_STATUS } from "@/config/labels"
import { formatMoney, formatNumber, formatShortDate } from "@/lib/format"
import { useCollection } from "@/stores/demo-store"
import type { Subscription } from "@/types/domain"
import { computeMrr, daysUntil } from "../domain/metrics"

export function SubscriptionsView() {
  const stores = useCollection("stores")
  const plans = useCollection("plans")
  const subscriptions = useCollection("subscriptions")
  const [status, setStatus] = useState(ALL)

  const rows = useMemo(() => subscriptions.filter((s) => status === ALL || s.status === status), [subscriptions, status])
  const mrr = computeMrr(subscriptions)
  const pastDue = subscriptions.filter((s) => s.status === "past_due")
  const storeOf = (id: string) => stores.find((s) => s.id === id)

  const columns: Column<Subscription>[] = [
    {
      id: "store",
      header: "Tienda",
      sortValue: (s) => storeOf(s.storeId)?.name ?? "",
      cell: (s) => {
        const store = storeOf(s.storeId)
        return store ? (
          <span className="flex items-center gap-2.5">
            <StoreMonogram name={store.name} color={store.brandColor} />
            <span className="font-medium">{store.name}</span>
          </span>
        ) : "—"
      },
    },
    { id: "plan", header: "Plan", sortValue: (s) => s.planId, cell: (s) => plans.find((p) => p.id === s.planId)?.name ?? "—" },
    { id: "amount", header: "Valor mensual", align: "right", sortValue: (s) => s.amount, cell: (s) => (s.amount ? formatMoney(s.amount) : "—") },
    { id: "started", header: "Inicio", sortValue: (s) => s.startedAt, cell: (s) => formatShortDate(s.startedAt), hideOnMobile: true },
    {
      id: "period",
      header: "Fin del periodo",
      sortValue: (s) => s.currentPeriodEnd,
      hideOnMobile: true,
      cell: (s) => {
        const days = daysUntil(s.currentPeriodEnd)
        return (
          <span>
            {formatShortDate(s.currentPeriodEnd)}
            {s.status !== "canceled" ? <span className="block text-xs text-muted-foreground">{days >= 0 ? `en ${days} días` : `hace ${-days} días`}</span> : null}
          </span>
        )
      },
    },
    { id: "status", header: "Estado", sortValue: (s) => s.status, cell: (s) => <StatusBadge tone={SUBSCRIPTION_STATUS[s.status].tone}>{SUBSCRIPTION_STATUS[s.status].label}</StatusBadge> },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Suscripciones y planes" description="Planes disponibles y estado de facturación de cada tienda. Los cobros son simulados." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="MRR" value={formatMoney(mrr)} hint="Suscripciones activas y con pago vencido" />
        <StatCard label="Pagos vencidos" value={formatNumber(pastDue.length)} hint={pastDue.length ? formatMoney(pastDue.reduce((a, s) => a + s.amount, 0)) + " por cobrar" : "Todo al día"} />
        <StatCard label="En periodo de prueba" value={formatNumber(subscriptions.filter((s) => s.status === "trialing").length)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {plans.map((plan) => {
          const count = stores.filter((s) => s.planId === plan.id).length
          return (
            <section key={plan.id} className="flex flex-col rounded-lg border bg-card p-5 shadow-xs">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-semibold">Plan {plan.name}</h2>
                <span className="text-xs text-muted-foreground">{count} tienda{count === 1 ? "" : "s"}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
              <p className="mt-4 text-2xl font-semibold tabular">
                {formatMoney(plan.priceMonthly)}
                <span className="text-sm font-normal text-muted-foreground"> / mes</span>
              </p>
              <ul className="mt-4 space-y-1.5 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{f}</li>
                ))}
              </ul>
              <dl className="mt-auto grid grid-cols-3 gap-2 border-t pt-4 text-center text-xs">
                <div><dt className="text-muted-foreground">Usuarios</dt><dd className="font-medium tabular">{plan.limits.users}</dd></div>
                <div><dt className="text-muted-foreground">Productos</dt><dd className="font-medium tabular">{formatNumber(plan.limits.products)}</dd></div>
                <div><dt className="text-muted-foreground">Almacenamiento</dt><dd className="font-medium tabular">{plan.limits.storageGb} GB</dd></div>
              </dl>
            </section>
          )
        })}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Suscripciones</h2>
          <FilterSelect label="Estado" allLabel="Todo estado" value={status} onChange={setStatus} options={Object.entries(SUBSCRIPTION_STATUS).map(([value, d]) => ({ value, label: d.label }))} className="w-48" />
        </div>
        <DataTable rows={rows} columns={columns} getRowId={(s) => s.id} rowHref={(s) => `/superadmin/stores/${s.storeId}`} initialSort={{ id: "amount", desc: true }} emptyTitle="Sin suscripciones" emptyDescription="Ninguna suscripción tiene ese estado." />
      </div>
    </div>
  )
}
