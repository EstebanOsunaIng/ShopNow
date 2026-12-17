"use client"

import { useState } from "react"
import { ArrowRight, Loader2, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { ORDER_STATUS, ORDER_TRANSITIONS } from "@/config/labels"
import type { Order, OrderStatus } from "@/types/domain"

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirmar pedido",
  preparing: "Iniciar preparación",
  ready: "Marcar listo",
  shipped: "Marcar enviado",
  delivered: "Marcar entregado",
}

/** Buttons for the allowed next states of an order, with an optional note. */
export function OrderActions({ order, size = "default", compact = false }: { order: Order; size?: "default" | "sm"; compact?: boolean }) {
  const [target, setTarget] = useState<OrderStatus | null>(null)
  const [note, setNote] = useState("")
  const { run, pending } = useAction()
  const next = ORDER_TRANSITIONS[order.status].filter((s) => !(order.deliveryMethod === "pickup" && s === "shipped"))
  const forward = next.filter((s) => s !== "cancelled")
  const canCancel = next.includes("cancelled")
  if (next.length === 0) return null

  return (
    <>
      {canCancel && !compact ? (
        <Button variant="outline" size={size} className="text-danger hover:text-danger" onClick={() => setTarget("cancelled")}><XCircle /> Cancelar</Button>
      ) : null}
      {forward.map((s) => (
        <Button key={s} size={size} onClick={() => setTarget(s)}>
          {ACTION_LABEL[s] ?? ORDER_STATUS[s].label}
          {compact ? null : <ArrowRight />}
        </Button>
      ))}
      <Dialog open={target !== null} onOpenChange={(v) => { if (!v) { setTarget(null); setNote("") } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{target === "cancelled" ? `Cancelar pedido ${order.number}` : `${target ? ACTION_LABEL[target] : ""} · ${order.number}`}</DialogTitle>
            <DialogDescription>{target ? ORDER_STATUS[target].description : ""}{target === "delivered" ? " Al entregar se registra la venta y se descuentan las existencias." : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="order-note">{target === "cancelled" ? "Motivo de la cancelación *" : "Nota (opcional)"}</Label>
            <Textarea id="order-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={target === "shipped" ? "Ej. guía de la transportadora" : ""} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>Volver</Button>
            <Button
              variant={target === "cancelled" ? "destructive" : "default"}
              disabled={pending || (target === "cancelled" && note.trim().length < 5)}
              onClick={async () => {
                if (!target) return
                const ok = await run(() => services.orders.transition(order.id, target, note.trim()), `Pedido ${order.number}: ${ORDER_STATUS[target].label.toLowerCase()}`)
                if (ok) { setTarget(null); setNote("") }
              }}
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
