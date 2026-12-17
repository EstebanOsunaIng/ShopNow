"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Field } from "@/components/shared/field"
import { VariantPicker } from "@/modules/inventory/components/variant-picker"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { formatMoney } from "@/lib/format"
import { variantLabel } from "@/modules/products/domain/variants"
import { daysAgo } from "@/lib/demo-clock"

interface Line { variantId: string; quantity: number; unitCost: number }

export function NewPurchaseDialog() {
  const router = useRouter()
  const suppliers = useCollection("suppliers")
  const { variantById, productById } = useLookups()
  const { run, pending } = useAction()
  const [open, setOpen] = useState(false)
  const [supplierId, setSupplierId] = useState("")
  const [expectedAt, setExpectedAt] = useState(() => daysAgo(-10).slice(0, 10))
  const [notes, setNotes] = useState("")
  const [lines, setLines] = useState<Line[]>([])
  const [submitted, setSubmitted] = useState(false)

  const total = lines.reduce((a, l) => a + l.quantity * l.unitCost, 0)
  const invalidLine = lines.some((l) => !Number.isInteger(l.quantity) || l.quantity <= 0 || l.unitCost < 0)
  const valid = supplierId && lines.length > 0 && !invalidLine && expectedAt

  async function save(send: boolean) {
    setSubmitted(true)
    if (!valid) return
    const created = await run(
      () => services.purchases.create({ supplierId, expectedAt: new Date(`${expectedAt}T12:00:00-05:00`).toISOString(), notes, lines, send }),
      (p) => `Orden ${p.number} ${send ? "enviada al proveedor (simulado)" : "guardada como borrador"}`,
    )
    if (created) {
      setOpen(false)
      setLines([]); setSupplierId(""); setNotes(""); setSubmitted(false)
      router.push(`/purchases/${created.id}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus /> Nueva orden de compra</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nueva orden de compra</DialogTitle>
          <DialogDescription>Las existencias solo aumentan cuando se confirma la recepción de la mercancía.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Proveedor" htmlFor="po-supplier" required error={submitted && !supplierId ? "Selecciona un proveedor." : undefined}>
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger id="po-supplier" className="w-full" aria-invalid={submitted && !supplierId ? true : undefined}><SelectValue placeholder="Selecciona" /></SelectTrigger>
                <SelectContent>{suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Fecha estimada de llegada" htmlFor="po-date" required>
              <Input id="po-date" type="date" value={expectedAt} onChange={(e) => setExpectedAt(e.target.value)} />
            </Field>
          </div>
          <div className="space-y-2">
            <VariantPicker onSelect={(id) => { const v = variantById.get(id)!; setLines((l) => [...l, { variantId: id, quantity: 6, unitCost: productById.get(v.productId)?.cost ?? 0 }]) }} excludeIds={lines.map((l) => l.variantId)} className="w-full" />
            {submitted && lines.length === 0 ? <p className="text-xs text-danger">Agrega al menos un producto.</p> : null}
            {lines.length > 0 ? (
              <div className="relative overflow-x-auto rounded-md border">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                    <tr><th className="px-3 py-2 font-medium">Producto</th><th className="px-3 py-2 font-medium">Cantidad</th><th className="px-3 py-2 font-medium">Costo unitario</th><th className="px-3 py-2 text-right font-medium">Subtotal</th><th /></tr>
                  </thead>
                  <tbody className="divide-y">
                    {lines.map((line, index) => {
                      const v = variantById.get(line.variantId)!
                      const p = productById.get(v.productId)!
                      const update = (patch: Partial<Line>) => setLines((all) => all.map((l, i) => (i === index ? { ...l, ...patch } : l)))
                      return (
                        <tr key={line.variantId}>
                          <td className="px-3 py-2"><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{variantLabel(v)}</p></td>
                          <td className="px-3 py-2"><Input type="number" min={1} className="h-8 w-20" aria-label="Cantidad" aria-invalid={line.quantity <= 0 ? true : undefined} value={line.quantity} onChange={(e) => update({ quantity: Math.floor(Number(e.target.value)) })} /></td>
                          <td className="px-3 py-2"><Input type="number" min={0} step={100} className="h-8 w-28" aria-label="Costo unitario" value={line.unitCost} onChange={(e) => update({ unitCost: Math.max(0, Number(e.target.value)) })} /></td>
                          <td className="tabular px-3 py-2 text-right">{formatMoney(line.quantity * line.unitCost)}</td>
                          <td className="px-2"><Button variant="ghost" size="icon-sm" aria-label="Quitar" onClick={() => setLines((all) => all.filter((_, i) => i !== index))}><Trash2 /></Button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot><tr className="border-t"><td colSpan={3} className="px-3 py-2 text-right text-muted-foreground">Total</td><td className="tabular px-3 py-2 text-right font-semibold">{formatMoney(total)}</td><td /></tr></tfoot>
                </table>
              </div>
            ) : null}
            {invalidLine ? <p className="text-xs text-danger">Las cantidades deben ser enteros mayores que cero.</p> : null}
          </div>
          <Field label="Notas para el proveedor" htmlFor="po-notes"><Textarea id="po-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={pending} onClick={() => save(false)}>Guardar borrador</Button>
          <Button disabled={pending} onClick={() => save(true)}>{pending ? <Loader2 className="animate-spin" /> : null}Crear y enviar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
