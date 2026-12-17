"use client"

import Link from "next/link"
import { Ban, Receipt } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatusBadge } from "@/components/shared/status-badge"
import { DetailList } from "@/components/shared/detail-list"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { NotFoundState } from "@/components/shared/not-found-state"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { PAYMENT_METHOD, SALE_STATUS } from "@/config/labels"
import { formatDateTime, formatMoney } from "@/lib/format"
import { grossProfitOf } from "../domain/totals"
import { ReceiptPreview } from "./receipt-preview"
import { ReturnDialog } from "./return-dialog"

export function SaleDetail({ id }: { id: string }) {
  const sales = useCollection("sales")
  const returns = useCollection("returns")
  const stores = useCollection("stores")
  const { customerById, userById } = useLookups()
  const { run } = useAction()
  const sale = sales.find((s) => s.id === id)
  if (!sale) return <NotFoundState title="Venta no encontrada" backHref="/sales" backLabel="Ver ventas" />
  const customer = sale.customerId ? customerById.get(sale.customerId) : undefined
  const seller = userById.get(sale.sellerId)
  const saleReturns = returns.filter((r) => r.saleId === sale.id)
  const canReturn = sale.status === "completed" || sale.status === "partially_returned"

  return (
    <>
      <PageHeader
        back={{ href: "/sales", label: "Ventas" }}
        title={`Venta ${sale.number}`}
        meta={<StatusBadge tone={SALE_STATUS[sale.status].tone}>{SALE_STATUS[sale.status].label}</StatusBadge>}
        description={`${formatDateTime(sale.date)} · ${sale.channel === "pos" ? "Punto de venta" : "Pedido en línea"}`}
        actions={
          <>
            <Dialog>
              <DialogTrigger asChild><Button variant="outline"><Receipt /> Comprobante</Button></DialogTrigger>
              <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Comprobante interno</DialogTitle>
                  <DialogDescription>Vista previa. No es factura electrónica ni se envía a impresora.</DialogDescription>
                </DialogHeader>
                <ReceiptPreview sale={sale} store={stores[0]} customerName={customer?.name} sellerName={seller?.name} />
              </DialogContent>
            </Dialog>
            {canReturn ? <ReturnDialog sale={sale} /> : null}
            {sale.status === "completed" ? (
              <ConfirmDialog
                trigger={<Button variant="outline" className="text-danger hover:text-danger"><Ban /> Anular</Button>}
                title={`¿Anular la venta ${sale.number}?`}
                description="Las prendas regresan al inventario y la venta queda marcada como anulada. El registro no se borra."
                confirmLabel="Anular venta"
                destructive
                reasonLabel="Motivo de la anulación"
                onConfirm={(reason) => run(() => services.sales.void(sale.id, reason), "Venta anulada")}
              />
            ) : null}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Section title="Productos" description="Nombres y precios guardados al momento de la venta" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead className="hidden sm:table-cell">SKU</TableHead>
                  <TableHead className="text-right">Cant.</TableHead>
                  <TableHead className="text-right">Precio u.</TableHead>
                  <TableHead className="text-right">Desc.</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sale.items.map((item) => (
                  <TableRow key={item.variantId}>
                    <TableCell><Link href={`/products/${item.productId}`} className="font-medium hover:underline">{item.productName}</Link><p className="text-xs text-muted-foreground">{item.variantLabel}</p></TableCell>
                    <TableCell className="hidden font-mono text-xs sm:table-cell">{item.sku}</TableCell>
                    <TableCell className="tabular text-right">{item.quantity}</TableCell>
                    <TableCell className="tabular text-right">{formatMoney(item.unitPrice)}</TableCell>
                    <TableCell className="tabular text-right text-muted-foreground">{item.discount ? `−${formatMoney(item.discount)}` : "—"}</TableCell>
                    <TableCell className="tabular text-right font-medium">{formatMoney(item.unitPrice * item.quantity - item.discount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <dl className="ml-auto max-w-xs space-y-1 border-t p-4 text-sm">
              <div className="flex justify-between text-muted-foreground"><dt>Subtotal</dt><dd className="tabular">{formatMoney(sale.subtotal)}</dd></div>
              <div className="flex justify-between text-muted-foreground"><dt>Descuentos</dt><dd className="tabular">−{formatMoney(sale.discount)}</dd></div>
              <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd className="tabular">{formatMoney(sale.total)}</dd></div>
              <div className="flex justify-between text-xs text-muted-foreground"><dt>Utilidad bruta estimada</dt><dd className="tabular">{formatMoney(grossProfitOf(sale.items))}</dd></div>
            </dl>
          </Section>
          {saleReturns.length > 0 ? (
            <Section title="Devoluciones" flush>
              <ul className="divide-y">
                {saleReturns.map((r) => (
                  <li key={r.id} className="px-4 py-3 text-sm">
                    <div className="flex justify-between"><span className="font-medium">{r.number}</span><span className="tabular">−{formatMoney(r.amount)}</span></div>
                    <p className="text-xs text-muted-foreground">{formatDateTime(r.date)} · {r.items.map((i) => `${i.quantity} × ${i.productName} (${i.variantLabel})`).join(", ")} · {r.reason}</p>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
        <div className="space-y-4">
          <Section title="Pago">
            <DetailList items={[
              { label: "Método", value: PAYMENT_METHOD[sale.paymentMethod].label },
              { label: "Vendedor", value: seller?.name },
              { label: "Descuento autorizado por", value: sale.discountAuthorizedBy ? userById.get(sale.discountAuthorizedBy)?.name : "Sin descuento" },
              ...(sale.orderId ? [{ label: "Pedido de origen", value: <Link href={`/orders/${sale.orderId}`} className="text-highlight hover:underline">Ver pedido</Link> }] : []),
            ]} />
          </Section>
          <Section title="Cliente">
            {customer ? (
              <DetailList items={[
                { label: "Nombre", value: <Link href={`/customers/${customer.id}`} className="text-highlight hover:underline">{customer.name}</Link> },
                { label: "Teléfono", value: customer.phone },
                { label: "Correo", value: customer.email },
              ]} />
            ) : (
              <p className="text-sm text-muted-foreground">Consumidor final (sin datos de cliente).</p>
            )}
          </Section>
        </div>
      </div>
    </>
  )
}
