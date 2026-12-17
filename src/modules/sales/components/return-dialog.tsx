"use client"

import { useState } from "react"
import { Loader2, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DemoNotice } from "@/components/shared/demo-notice"
import { useCollection } from "@/stores/demo-store"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { returnedQuantities } from "@/services/mock/commerce"
import { PAYMENT_METHOD } from "@/config/labels"
import { formatMoney } from "@/lib/format"
import type { PaymentMethod, ReturnCondition, Sale } from "@/types/domain"

export function ReturnDialog({ sale }: { sale: Sale }) {
  const returns = useCollection("returns")
  const already = returnedQuantities({ returns }, sale.id)
  const [open, setOpen] = useState(false)
  const [qty, setQty] = useState<Record<string, number>>({})
  const [condition, setCondition] = useState<Record<string, ReturnCondition>>({})
  const [reason, setReason] = useState("")
  const [refund, setRefund] = useState<PaymentMethod>(sale.paymentMethod)
  const { run, pending } = useAction()

  const amount = sale.items.reduce((a, i) => a + (qty[i.variantId] ?? 0) * (i.unitPrice - Math.round(i.discount / i.quantity)), 0)
  const total = Object.values(qty).reduce((a, b) => a + b, 0)

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setQty({}); setReason("") } }}>
      <DialogTrigger asChild><Button variant="outline"><RotateCcw /> Registrar devolución</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Devolución de {sale.number}</DialogTitle>
          <DialogDescription>Selecciona las prendas devueltas y su estado. Las prendas en buen estado regresan al inventario.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-md border">
          {sale.items.map((item) => {
            const max = item.quantity - (already.get(item.variantId) ?? 0)
            return (
              <li key={item.variantId} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">{item.variantLabel} · {max} de {item.quantity} devolvibles</p>
                </div>
                <Input type="number" min={0} max={max} disabled={max === 0} className="h-8 w-16" aria-label={`Cantidad a devolver de ${item.productName}`} value={qty[item.variantId] ?? 0} onChange={(e) => setQty((q) => ({ ...q, [item.variantId]: Math.min(max, Math.max(0, Math.floor(Number(e.target.value)))) }))} />
                <Select value={condition[item.variantId] ?? "resellable"} onValueChange={(v) => setCondition((c) => ({ ...c, [item.variantId]: v as ReturnCondition }))} disabled={max === 0}>
                  <SelectTrigger className="h-8 w-36" aria-label="Estado de la prenda"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="resellable">Buen estado</SelectItem>
                    <SelectItem value="damaged">Dañada</SelectItem>
                  </SelectContent>
                </Select>
              </li>
            )
          })}
        </ul>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ret-reason">Motivo *</Label>
            <Textarea id="ret-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. cambio de talla, defecto de fábrica" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ret-refund">Reembolso por</Label>
            <Select value={refund} onValueChange={(v) => setRefund(v as PaymentMethod)}>
              <SelectTrigger id="ret-refund" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(PAYMENT_METHOD) as PaymentMethod[]).map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD[m].label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="rounded-md bg-muted/60 px-3 py-2">
            <p className="text-xs text-muted-foreground">Valor a reembolsar</p>
            <p className="tabular text-lg font-semibold">{formatMoney(amount)}</p>
          </div>
        </div>
        <DemoNotice>Se registran movimientos de devolución; las prendas dañadas salen después como pérdida para mantener la trazabilidad.</DemoNotice>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            disabled={pending || total === 0 || reason.trim().length < 3}
            onClick={async () => {
              const ok = await run(
                () => services.sales.createReturn({ saleId: sale.id, items: Object.entries(qty).map(([variantId, quantity]) => ({ variantId, quantity, condition: condition[variantId] ?? "resellable" })), reason: reason.trim(), refundMethod: refund }),
                (r) => `Devolución ${r.number} registrada`,
              )
              if (ok) { setOpen(false); setQty({}); setReason("") }
            }}
          >
            {pending ? <Loader2 className="animate-spin" /> : null}
            Confirmar devolución
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
