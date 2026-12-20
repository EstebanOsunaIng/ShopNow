"use client"

import Link from "next/link"
import { AlertTriangle, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatusBadge } from "@/components/shared/status-badge"
import { DetailList } from "@/components/shared/detail-list"
import { NotFoundState } from "@/components/shared/not-found-state"
import { DemoNotice } from "@/components/shared/demo-notice"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { ORDER_STATUS, PAYMENT_METHOD } from "@/config/labels"
import { formatDateTime, formatMoney } from "@/lib/format"
import { availableStock, RESERVING_STATUSES } from "@/modules/inventory/domain/stock"
import { OrderActions } from "./order-actions"
import { OrderTimeline } from "./order-timeline"
import { OrderItemPhoto } from "./order-item-photo"

export function OrderDetail({ id }: { id: string }) {
  const orders = useCollection("orders")
  const storeName = useCollection("stores")[0]?.name ?? "la tienda"
  const sales = useCollection("sales")
  const { customerById, variantById, productById, reserved, userById } = useLookups()
  const order = orders.find((o) => o.id === id)
  if (!order) return <NotFoundState title="Pedido no encontrado" backHref="/orders" backLabel="Ver pedidos" />
  const customer = customerById.get(order.customerId)
  const reserving = RESERVING_STATUSES.includes(order.status)
  const sale = sales.find((s) => s.orderId === order.id)
  const shortages = order.items.filter((item) => {
    const v = variantById.get(item.variantId)
    // Exclude this order's own reservation when checking availability
    return order.status === "pending" && (!v || availableStock(v, reserved, item.quantity) < item.quantity)
  })

  return (
    <>
      <PageHeader
        back={{ href: "/orders", label: "Pedidos" }}
        title={`Pedido ${order.number}`}
        meta={<StatusBadge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</StatusBadge>}
        description={`Recibido ${formatDateTime(order.date)} desde la tienda virtual`}
        actions={<OrderActions order={order} />}
      />
      {shortages.length > 0 ? (
        <p className="mb-4 flex items-start gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          No hay existencias suficientes para {shortages.map((s) => `${s.productName} (${s.variantLabel})`).join(", ")}. Confirmar no será posible hasta reponer inventario.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Section title="Productos" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Prenda</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead className="text-right">Cant.</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Disponible</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.items.map((item) => {
                  const v = variantById.get(item.variantId)
                  return (
                    <TableRow key={item.variantId}>
                      <TableCell className="w-16 py-2"><OrderItemPhoto item={item} product={productById.get(item.productId)} variant={v} /></TableCell>
                      <TableCell><Link href={`/products/${item.productId}`} className="font-medium hover:underline">{item.productName}</Link><p className="text-xs text-muted-foreground">{item.variantLabel}</p></TableCell>
                      <TableCell className="tabular text-right">{item.quantity}</TableCell>
                      <TableCell className="tabular hidden text-right text-muted-foreground sm:table-cell">{v ? `${v.stock} en stock` : "—"}</TableCell>
                      <TableCell className="tabular text-right">{formatMoney(item.unitPrice)}</TableCell>
                      <TableCell className="tabular text-right font-medium">{formatMoney(item.unitPrice * item.quantity)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            <dl className="ml-auto max-w-xs space-y-1 border-t p-4 text-sm">
              <div className="flex justify-between text-muted-foreground"><dt>Subtotal</dt><dd className="tabular">{formatMoney(order.subtotal)}</dd></div>
              <div className="flex justify-between text-muted-foreground"><dt>Envío</dt><dd className="tabular">{order.shipping ? formatMoney(order.shipping) : "Sin costo"}</dd></div>
              <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd className="tabular">{formatMoney(order.total)}</dd></div>
            </dl>
          </Section>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Section title="Entrega y pago">
              <DetailList items={[
                { label: "Forma de entrega", value: order.deliveryMethod === "pickup" ? "Recoge en tienda" : "Domicilio" },
                { label: "Dirección", value: order.address },
                { label: "Pago acordado", value: `${PAYMENT_METHOD[order.paymentMethod].label} (coordinado con el cliente)` },
                { label: "Notas del cliente", value: order.notes || "—" },
              ]} />
            </Section>
            <Section title="Cliente">
              {customer ? (
                <>
                  <DetailList items={[
                    { label: "Nombre", value: <Link href={`/customers/${customer.id}`} className="text-highlight hover:underline">{customer.name}</Link> },
                    { label: "Celular", value: customer.phone },
                    { label: "Correo", value: customer.email },
                  ]} />
                  <Button size="sm" variant="outline" className="mt-4" asChild>
                    <a href={`https://wa.me/57${customer.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hola ${customer.name.split(" ")[0]}, te escribimos de ${storeName} sobre tu pedido ${order.number}.`)}`} target="_blank" rel="noreferrer"><MessageCircle /> Escribir por WhatsApp</a>
                  </Button>
                </>
              ) : null}
            </Section>
          </div>
        </div>
        <div className="space-y-4">
          <Section title="Seguimiento">
            <OrderTimeline order={order} users={userById} />
          </Section>
          <Section title="Inventario">
            <p className="text-sm text-muted-foreground">
              {reserving
                ? order.status === "pending"
                  ? "Reserva temporal activa: estas unidades no se pueden vender en el POS mientras el pedido esté pendiente."
                  : "Existencias comprometidas para este pedido."
                : order.status === "cancelled"
                  ? "La reserva fue liberada al cancelar el pedido."
                  : "Las unidades se descontaron del inventario al entregar el pedido."}
            </p>
            {sale ? <p className="mt-2 text-sm">Venta generada: <Link href={`/sales/${sale.id}`} className="font-medium text-highlight hover:underline">{sale.number}</Link></p> : null}
            <DemoNotice className="mt-3">Política de demostración: la venta se registra al marcar el pedido como entregado. La política definitiva está pendiente de decisión.</DemoNotice>
          </Section>
        </div>
      </div>
    </>
  )
}
