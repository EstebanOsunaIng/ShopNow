"use client"

import { useMemo } from "react"
import Link from "next/link"
import { History, Mail, MessageCircle, Pencil, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { DetailList } from "@/components/shared/detail-list"
import { NotFoundState } from "@/components/shared/not-found-state"
import { useCollection, useCurrentUser } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { formatDate, formatMoney, initials } from "@/lib/format"
import { customerMetrics, maskDocument, maskEmail, SEGMENT_LABEL } from "../domain/metrics"
import { CustomerFormDialog } from "./customer-form-dialog"
import { CustomerHistoryTable, toHistory } from "./customer-history-table"

export function CustomerDetail({ id }: { id: string }) {
  const customers = useCollection("customers")
  const sales = useCollection("sales")
  const orders = useCollection("orders")
  const products = useCollection("products")
  const { categoryById } = useLookups()
  const user = useCurrentUser()
  const canSeeContact = user.role !== "SELLER"
  const customer = customers.find((c) => c.id === id)
  const metrics = useMemo(() => (customer ? customerMetrics(customer, sales, orders, products) : null), [customer, sales, orders, products])
  const history = useMemo(() => toHistory(sales.filter((s) => s.customerId === id), orders.filter((o) => o.customerId === id)), [sales, orders, id])

  if (!customer || !metrics) return <NotFoundState title="Cliente no encontrado" backHref="/customers" backLabel="Ver clientes" />
  const whatsapp = `https://wa.me/57${customer.phone.replace(/\D/g, "")}`

  return (
    <>
      <PageHeader
        back={{ href: "/customers", label: "Clientes" }}
        title={
          <span className="flex items-center gap-3">
            <Avatar className="size-10"><AvatarFallback className="bg-accent text-sm text-accent-foreground">{initials(customer.name)}</AvatarFallback></Avatar>
            {customer.name}
          </span>
        }
        meta={<StatusBadge tone="primary">{SEGMENT_LABEL[metrics.segment]}</StatusBadge>}
        description={`Cliente desde ${formatDate(customer.createdAt)} · ${customer.city}`}
        actions={
          <>
            <Button variant="outline" asChild><Link href={`/customers/${customer.id}/history`}><History /> Historial completo</Link></Button>
            <CustomerFormDialog customer={customer} trigger={<Button variant="outline"><Pencil /> Editar</Button>} />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total comprado" value={formatMoney(metrics.totalSpent)} hint={`${metrics.purchases} compras`} />
        <StatCard label="Ticket promedio" value={formatMoney(metrics.averageTicket)} />
        <StatCard label="Frecuencia de compra" value={metrics.frequencyDays !== null ? `Cada ${metrics.frequencyDays} días` : "—"} hint={metrics.frequencyDays === null ? "Requiere 2 o más compras" : undefined} />
        <StatCard label="Última compra" value={metrics.lastPurchase ? formatDate(metrics.lastPurchase) : "—"} hint={`${metrics.orders} pedidos en línea`} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Section title="Contacto">
            <DetailList items={[
              { label: "Correo", value: canSeeContact ? customer.email : maskEmail(customer.email) },
              { label: "Celular", value: canSeeContact ? customer.phone : `•••• ${customer.phone.slice(-4)}` },
              { label: "Documento", value: customer.document ? (canSeeContact ? customer.document : maskDocument(customer.document)) : "—" },
              { label: "Ciudad", value: customer.city },
            ]} />
            {canSeeContact ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" asChild><a href={`mailto:${customer.email}`}><Mail /> Correo</a></Button>
                <Button size="sm" variant="outline" asChild><a href={`tel:${customer.phone.replace(/\s/g, "")}`}><Phone /> Llamar</a></Button>
                <Button size="sm" variant="outline" asChild><a href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a></Button>
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">Tu rol no permite ver los datos personales completos.</p>
            )}
          </Section>
          <Section title="Preferencias">
            <DetailList items={[
              { label: "Talla preferida", value: customer.preferredSize || "—" },
              { label: "Categoría favorita", value: metrics.favoriteCategoryId ? categoryById.get(metrics.favoriteCategoryId)?.name : "—" },
              { label: "Etiquetas", value: customer.tags.length ? <span className="flex flex-wrap gap-1">{customer.tags.map((t) => <StatusBadge key={t} tone="neutral" dot={false}>{t}</StatusBadge>)}</span> : "—" },
              { label: "Notas", value: customer.notes || "—" },
            ]} />
          </Section>
        </div>
        <Section title="Compras y pedidos recientes" action={<Button variant="ghost" size="sm" asChild><Link href={`/customers/${customer.id}/history`}>Ver todo</Link></Button>} flush className="min-w-0">
          <div className="p-3"><CustomerHistoryTable rows={history.slice(0, 6)} pageSize={6} /></div>
        </Section>
      </div>
    </>
  )
}
