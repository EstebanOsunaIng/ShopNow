"use client"

import Link from "next/link"
import { ExternalLink, Lock, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { Section } from "@/components/shared/section"
import { DetailList } from "@/components/shared/detail-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { StoreMonogram } from "@/components/shared/brand"
import { NotFoundState } from "@/components/shared/not-found-state"
import { STORE_STATUS, SUBSCRIPTION_STATUS } from "@/config/labels"
import { formatDate, formatDateTime, formatMoney, formatMoneyCompact, formatNumber, formatShortDate } from "@/lib/format"
import { useCollection } from "@/stores/demo-store"
import type { PlatformAuditEvent } from "@/types/domain"
import { daysUntil } from "../domain/metrics"
import { StoreStatusAction } from "./store-status-action"

const AUDIT_LABEL: Record<PlatformAuditEvent["action"], string> = {
  store_suspended: "Tienda suspendida",
  store_activated: "Tienda activada",
  support_access_requested: "Solicitud de acceso de soporte",
}

export function PlatformStoreDetail({ id }: { id: string }) {
  const stores = useCollection("stores")
  const plans = useCollection("plans")
  const subscriptions = useCollection("subscriptions")
  const audit = useCollection("platformAudit")

  const store = stores.find((s) => s.id === id)
  if (!store) return <NotFoundState title="Tienda no encontrada" backHref="/superadmin/stores" backLabel="Volver a tiendas" />

  const plan = plans.find((p) => p.id === store.planId)
  const sub = subscriptions.find((s) => s.storeId === store.id)
  const events = audit.filter((e) => e.storeId === store.id)
  const remaining = sub ? daysUntil(sub.currentPeriodEnd) : null

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/superadmin/stores", label: "Tiendas" }}
        title={
          <span className="flex items-center gap-3">
            <StoreMonogram name={store.name} color={store.brandColor} className="size-10 text-sm" />
            {store.name}
          </span>
        }
        meta={<StatusBadge tone={STORE_STATUS[store.status].tone}>{STORE_STATUS[store.status].label}</StatusBadge>}
        description={`${store.city} · en la plataforma desde el ${formatDate(store.createdAt)}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/shop/${store.slug}`} target="_blank"><ExternalLink /> Tienda pública</Link>
            </Button>
            <StoreStatusAction store={store} />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ventas procesadas (30 días)" value={formatMoneyCompact(store.metrics.monthlyGMV)} hint="Agregado, sin detalle de transacciones" />
        <StatCard label="Pedidos y ventas (30 días)" value={formatNumber(store.metrics.orders30d)} />
        <StatCard label="Productos activos" value={formatNumber(store.metrics.activeProducts)} hint={plan ? `Límite del plan: ${formatNumber(plan.limits.products)}` : undefined} />
        <StatCard label="Usuarios" value={formatNumber(store.metrics.users)} hint={plan ? `Límite del plan: ${plan.limits.users}` : undefined} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <Section title="Suscripción">
            {sub && plan ? (
              <div className="space-y-5">
                <DetailList
                  columns={2}
                  items={[
                    { label: "Plan", value: `${plan.name} · ${formatMoney(plan.priceMonthly)} / mes` },
                    { label: "Estado de pago", value: <StatusBadge tone={SUBSCRIPTION_STATUS[sub.status].tone} dot={false}>{SUBSCRIPTION_STATUS[sub.status].label}</StatusBadge> },
                    { label: "Valor facturado", value: sub.amount ? formatMoney(sub.amount) : "Sin cobro (prueba)" },
                    {
                      label: sub.status === "canceled" ? "Finalizó" : "Fin del periodo",
                      value: `${formatShortDate(sub.currentPeriodEnd)}${remaining !== null && remaining >= 0 && sub.status !== "canceled" ? ` (en ${remaining} días)` : ""}`,
                    },
                    { label: "Cliente desde", value: formatShortDate(sub.startedAt) },
                    { label: "Almacenamiento incluido", value: `${plan.limits.storageGb} GB` },
                  ]}
                />
                <div>
                  <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Historial de facturación</h3>
                  <ol className="space-y-2 border-l pl-4">
                    {[...sub.events].reverse().map((e, i) => (
                      <li key={i} className="relative text-sm">
                        <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-border ring-2 ring-card" aria-hidden />
                        <span className="text-muted-foreground">{formatShortDate(e.date)} · </span>
                        {e.description}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">La tienda no tiene suscripción registrada.</p>
            )}
          </Section>

          <Section title="Registro de auditoría" description="Acciones de la plataforma sobre esta tienda." bodyClassName="p-0" flush>
            {events.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">Sin acciones registradas.</p>
            ) : (
              <ul className="divide-y">
                {events.map((e) => (
                  <li key={e.id} className="px-4 py-3">
                    <p className="text-sm font-medium">{AUDIT_LABEL[e.action]}</p>
                    <p className="text-sm text-muted-foreground">{e.reason}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(e.date)} · {e.actor}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Datos de la tienda">
            <DetailList
              items={[
                { label: "Propietario(a)", value: store.ownerName },
                { label: "NIT", value: store.taxId },
                { label: "Correo de contacto", value: store.email },
                { label: "Teléfono", value: store.phone },
                { label: "Dirección pública", value: store.address },
                { label: "URL de la tienda", value: `/shop/${store.slug}` },
              ]}
            />
          </Section>
          <section className="rounded-lg border border-dashed bg-card p-4">
            <div className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted"><Lock className="size-4 text-muted-foreground" aria-hidden /></span>
              <div className="space-y-1.5 text-sm">
                <p className="font-medium">Datos comerciales privados</p>
                <p className="text-muted-foreground">
                  Ventas individuales, clientes, costos y márgenes pertenecen a la tienda. El superadmin solo ve agregados. Un acceso de soporte requerirá autorización de la tienda y quedará en el registro de auditoría (fase de backend).
                </p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="size-3.5" aria-hidden /> Principio de acceso mínimo</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
