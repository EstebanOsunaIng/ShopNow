"use client"

import { useState } from "react"
import Link from "next/link"
import { Loader2, PackageCheck, Send, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatusBadge } from "@/components/shared/status-badge"
import { DetailList } from "@/components/shared/detail-list"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { NotFoundState } from "@/components/shared/not-found-state"
import { DemoNotice } from "@/components/shared/demo-notice"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { PURCHASE_STATUS } from "@/config/labels"
import { formatDate, formatDateTime, formatMoney } from "@/lib/format"
import { purchaseProgress, purchaseTotal } from "../domain/purchases"
import type { Purchase } from "@/types/domain"

function ReceiveDialog({ purchase }: { purchase: Purchase }) {
  const [open, setOpen] = useState(false)
  const pendingLines = purchase.items.filter((i) => i.received < i.quantity)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [note, setNote] = useState("")
  const { run, pending } = useAction()
  const invalid = pendingLines.some((i) => {
    const q = quantities[i.variantId] ?? 0
    return q < 0 || q > i.quantity - i.received || !Number.isInteger(q)
  })
  const total = Object.values(quantities).reduce((a, b) => a + (b || 0), 0)

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setQuantities(Object.fromEntries(pendingLines.map((i) => [i.variantId, i.quantity - i.received]))) }}>
      <DialogTrigger asChild><Button><PackageCheck /> Recibir mercancía</Button></DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Recepción de {purchase.number}</DialogTitle>
          <DialogDescription>Indica lo que llegó físicamente. Puedes registrar una recepción parcial.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-md border">
          {pendingLines.map((item) => {
            const max = item.quantity - item.received
            const value = quantities[item.variantId] ?? 0
            return (
              <li key={item.variantId} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">{item.variantLabel} · pendiente {max}</p>
                </div>
                <Input type="number" min={0} max={max} className="h-8 w-20" aria-label={`Recibido ${item.productName} ${item.variantLabel}`} aria-invalid={value > max || value < 0 ? true : undefined} value={value} onChange={(e) => setQuantities((q) => ({ ...q, [item.variantId]: Math.floor(Number(e.target.value)) }))} />
              </li>
            )
          })}
        </ul>
        {invalid ? <p className="text-xs text-danger">Las cantidades deben estar entre 0 y lo pendiente.</p> : null}
        <div className="space-y-1.5">
          <Label htmlFor="receipt-note">Observaciones de la recepción</Label>
          <Textarea id="receipt-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. una caja llegó húmeda" />
        </div>
        <DemoNotice>Al confirmar se generan movimientos de inventario tipo “Recepción de compra”.</DemoNotice>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            disabled={pending || invalid || total === 0}
            onClick={async () => {
              const ok = await run(() => services.purchases.receive(purchase.id, quantities, note.trim()), `${total} unidades ingresaron al inventario`)
              if (ok) { setOpen(false); setNote("") }
            }}
          >
            {pending ? <Loader2 className="animate-spin" /> : null}
            Confirmar recepción ({total} u.)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PurchaseDetail({ id }: { id: string }) {
  const purchases = useCollection("purchases")
  const { supplierById, userById } = useLookups()
  const { run } = useAction()
  const purchase = purchases.find((p) => p.id === id)
  if (!purchase) return <NotFoundState title="Orden de compra no encontrada" backHref="/purchases" backLabel="Ver órdenes" />
  const supplier = supplierById.get(purchase.supplierId)
  const progress = purchaseProgress(purchase)
  const canReceive = purchase.status === "ordered" || purchase.status === "partial"

  return (
    <>
      <PageHeader
        back={{ href: "/purchases", label: "Órdenes de compra" }}
        title={`Orden ${purchase.number}`}
        meta={<StatusBadge tone={PURCHASE_STATUS[purchase.status].tone}>{PURCHASE_STATUS[purchase.status].label}</StatusBadge>}
        description={`${supplier?.name} · creada el ${formatDate(purchase.createdAt)}`}
        actions={
          <>
            {purchase.status === "draft" || (purchase.status === "ordered" && progress.received === 0) ? (
              <ConfirmDialog
                trigger={<Button variant="outline"><XCircle /> Cancelar orden</Button>}
                title="¿Cancelar la orden de compra?"
                description="La orden quedará como cancelada en el historial. No afecta el inventario."
                confirmLabel="Cancelar orden"
                destructive
                onConfirm={() => run(() => services.purchases.setStatus(purchase.id, "cancelled"), "Orden cancelada")}
              />
            ) : null}
            {purchase.status === "draft" ? (
              <Button onClick={() => run(() => services.purchases.setStatus(purchase.id, "ordered"), "Orden enviada al proveedor (simulado)")}><Send /> Enviar al proveedor</Button>
            ) : null}
            {canReceive ? <ReceiveDialog purchase={purchase} /> : null}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Section title="Productos" description={`${progress.received} de ${progress.ordered} unidades recibidas`} flush>
            <div className="px-4 pt-3">
              <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-success transition-all" style={{ width: `${progress.ratio * 100}%` }} /></div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead className="text-right">Pedido</TableHead>
                  <TableHead className="text-right">Recibido</TableHead>
                  <TableHead className="text-right">Pendiente</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Costo u.</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchase.items.map((item) => (
                  <TableRow key={item.variantId}>
                    <TableCell><Link href={`/products/${item.productId}`} className="font-medium hover:underline">{item.productName}</Link><p className="text-xs text-muted-foreground">{item.variantLabel}</p></TableCell>
                    <TableCell className="tabular text-right">{item.quantity}</TableCell>
                    <TableCell className="tabular text-right">{item.received}</TableCell>
                    <TableCell className="tabular text-right">{item.quantity - item.received > 0 ? <span className="font-medium text-warning">{item.quantity - item.received}</span> : "—"}</TableCell>
                    <TableCell className="tabular hidden text-right sm:table-cell">{formatMoney(item.unitCost)}</TableCell>
                    <TableCell className="tabular text-right">{formatMoney(item.unitCost * item.quantity)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={5} className="text-right">Total</TableCell>
                  <TableCell className="tabular text-right font-semibold">{formatMoney(purchaseTotal(purchase))}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </Section>
          <Section title="Recepciones">
            {purchase.receipts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aún no se ha recibido mercancía de esta orden.</p>
            ) : (
              <ol className="space-y-3">
                {purchase.receipts.map((r, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <PackageCheck className="mt-0.5 size-4 text-success" aria-hidden />
                    <div>
                      <p><span className="font-medium">{r.units} unidades</span> recibidas por {userById.get(r.userId)?.name}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(r.date)}{r.note ? ` · ${r.note}` : ""}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
        <div className="space-y-4">
          <Section title="Proveedor">
            <DetailList items={[
              { label: "Razón social", value: <Link href="/suppliers" className="hover:underline">{supplier?.name}</Link> },
              { label: "Contacto", value: `${supplier?.contactName} · ${supplier?.phone}` },
              { label: "Correo", value: supplier?.email },
            ]} />
          </Section>
          <Section title="Detalles">
            <DetailList items={[
              { label: "Llegada estimada", value: formatDate(purchase.expectedAt) },
              { label: "Notas", value: purchase.notes || "—" },
            ]} />
          </Section>
        </div>
      </div>
    </>
  )
}
