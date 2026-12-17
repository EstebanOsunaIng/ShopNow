"use client"

import { useState } from "react"
import { ArrowDownLeft, ArrowUpRight, Loader2, Lock, LockOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { DemoNotice } from "@/components/shared/demo-notice"
import { EmptyState } from "@/components/shared/empty-state"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { PAYMENT_METHOD } from "@/config/labels"
import { formatDateTime, formatMoney, formatTime } from "@/lib/format"
import { summarizeSession } from "../domain/summary"
import type { CashMovementType } from "@/types/domain"
import { cn } from "@/lib/utils"

const MOVEMENT_LABEL: Record<CashMovementType, string> = { opening: "Apertura", sale: "Venta", income: "Ingreso", expense: "Egreso", refund: "Reembolso" }

function AmountDialog({ trigger, title, description, label, confirm, onSubmit, withConcept = false, extra }: { trigger: React.ReactNode; title: string; description: string; label: string; confirm: string; withConcept?: boolean; extra?: (amount: number) => React.ReactNode; onSubmit: (amount: number, concept: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState("")
  const [concept, setConcept] = useState("")
  const [pending, setPending] = useState(false)
  const value = Number(amount)
  const invalid = amount === "" || !Number.isFinite(value) || value < 0 || (withConcept && (value === 0 || concept.trim().length < 3))
  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setAmount(""); setConcept("") } }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (invalid) return
            setPending(true)
            const ok = await onSubmit(value, concept.trim())
            setPending(false)
            if (ok !== undefined) setOpen(false)
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="cash-amount">{label}</Label>
            <Input id="cash-amount" type="number" min={0} step={1000} inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          {withConcept ? (
            <div className="space-y-1.5">
              <Label htmlFor="cash-concept">Concepto</Label>
              <Input id="cash-concept" value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="Ej. pago de domicilio" />
            </div>
          ) : null}
          {extra?.(Number.isFinite(value) ? value : 0)}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={invalid || pending}>{pending ? <Loader2 className="animate-spin" /> : null}{confirm}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function CashRegisterView() {
  const sessions = useCollection("cashSessions")
  const { userById } = useLookups()
  const { run } = useAction()
  const current = sessions.find((s) => s.status === "open")
  const summary = current ? summarizeSession(current) : null
  const history = sessions.filter((s) => s.status === "closed")

  return (
    <>
      <PageHeader
        title="Caja"
        description="Apertura, movimientos de efectivo y cierre con arqueo. Las ventas con tarjeta o transferencia no afectan el efectivo en caja."
        meta={current ? <StatusBadge tone="success">Abierta</StatusBadge> : <StatusBadge tone="neutral">Cerrada</StatusBadge>}
        actions={
          current && summary ? (
            <>
              <AmountDialog trigger={<Button variant="outline"><ArrowDownLeft /> Ingreso</Button>} title="Registrar ingreso de efectivo" description="Dinero que entra a la caja sin ser una venta." label="Valor" confirm="Registrar" withConcept onSubmit={(amount, concept) => run(() => services.cash.addMovement({ type: "income", amount, concept }), "Ingreso registrado")} />
              <AmountDialog trigger={<Button variant="outline"><ArrowUpRight /> Egreso</Button>} title="Registrar egreso de efectivo" description="Pagos menores hechos con el efectivo de la caja." label="Valor" confirm="Registrar" withConcept onSubmit={(amount, concept) => run(() => services.cash.addMovement({ type: "expense", amount, concept }), "Egreso registrado")} />
              <AmountDialog
                trigger={<Button><Lock /> Cerrar caja</Button>}
                title="Cierre y arqueo"
                description={`Efectivo esperado: ${formatMoney(summary.expectedCash)}. Cuenta el dinero y registra el valor real.`}
                label="Efectivo contado"
                confirm="Cerrar caja"
                extra={(counted) => {
                  const diff = counted - summary.expectedCash
                  return <p className={cn("rounded-md px-3 py-2 text-sm", diff === 0 ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}>{diff === 0 ? "Sin diferencias." : `Diferencia: ${diff > 0 ? "sobrante" : "faltante"} de ${formatMoney(Math.abs(diff))}`}</p>
                }}
                onSubmit={(amount) => run(() => services.cash.close(amount), "Caja cerrada")}
              />
            </>
          ) : (
            <AmountDialog trigger={<Button><LockOpen /> Abrir caja</Button>} title="Abrir caja" description="Registra la base de efectivo con la que inicia el turno." label="Base de apertura" confirm="Abrir caja" onSubmit={(amount) => run(() => services.cash.open(amount), "Caja abierta")} />
          )
        }
      />

      {current && summary ? (
        <>
          <p className="mb-3 text-sm text-muted-foreground">Caja principal · abierta por {userById.get(current.openedBy)?.name} a las {formatTime(current.openedAt)}</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Efectivo esperado en caja" value={formatMoney(summary.expectedCash)} hint="Base + ventas en efectivo + ingresos − egresos" className="col-span-2 lg:col-span-1" />
            <StatCard label="Ventas del turno" value={formatMoney(summary.totalSales)} hint="Todos los métodos" />
            <StatCard label="Ventas en efectivo" value={formatMoney(summary.cashSales)} />
            <StatCard label="Egresos" value={formatMoney(summary.expenses + summary.refunds)} hint={summary.income ? `Ingresos ${formatMoney(summary.income)}` : undefined} />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <Section title="Movimientos del turno" flush>
              <Table>
                <TableHeader><TableRow><TableHead>Hora</TableHead><TableHead>Tipo</TableHead><TableHead>Concepto</TableHead><TableHead className="hidden sm:table-cell">Método</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader>
                <TableBody>
                  {[...current.movements].reverse().map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-muted-foreground">{formatTime(m.date)}</TableCell>
                      <TableCell><StatusBadge tone={m.type === "expense" || m.type === "refund" ? "warning" : m.type === "sale" ? "info" : "neutral"}>{MOVEMENT_LABEL[m.type]}</StatusBadge></TableCell>
                      <TableCell>{m.concept}</TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">{PAYMENT_METHOD[m.paymentMethod].label}</TableCell>
                      <TableCell className={cn("tabular text-right font-medium", (m.type === "expense" || m.type === "refund") && "text-danger")}>{m.type === "expense" || m.type === "refund" ? "−" : ""}{formatMoney(m.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Section>
            <Section title="Ventas por método de pago">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt>Efectivo</dt><dd className="tabular font-medium">{formatMoney(summary.cashSales)}</dd></div>
                {(["card", "transfer", "nequi"] as const).map((m) => (
                  <div key={m} className="flex justify-between"><dt>{PAYMENT_METHOD[m].label}</dt><dd className="tabular font-medium">{formatMoney(summary.otherSales[m])}</dd></div>
                ))}
                <div className="flex justify-between border-t pt-2 font-semibold"><dt>Total</dt><dd className="tabular">{formatMoney(summary.totalSales)}</dd></div>
              </dl>
              <DemoNotice className="mt-4">Los ingresos de caja no son utilidad: el arqueo controla el efectivo, no la rentabilidad.</DemoNotice>
            </Section>
          </div>
        </>
      ) : (
        <Section>
          <EmptyState icon={Lock} title="La caja está cerrada" description="Ábrela con la base de efectivo para empezar a registrar ventas del turno." />
        </Section>
      )}

      <Section title="Cierres anteriores" className="mt-6" flush>
        <Table>
          <TableHeader><TableRow><TableHead>Apertura</TableHead><TableHead className="hidden md:table-cell">Cierre</TableHead><TableHead className="hidden md:table-cell">Responsable</TableHead><TableHead className="text-right">Ventas</TableHead><TableHead className="text-right">Esperado</TableHead><TableHead className="text-right">Contado</TableHead><TableHead className="text-right">Diferencia</TableHead></TableRow></TableHeader>
          <TableBody>
            {history.map((s) => {
              const sum = summarizeSession(s)
              return (
                <TableRow key={s.id}>
                  <TableCell>{formatDateTime(s.openedAt)}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{s.closedAt ? formatDateTime(s.closedAt) : "—"}</TableCell>
                  <TableCell className="hidden md:table-cell">{userById.get(s.closedBy ?? s.openedBy)?.name}</TableCell>
                  <TableCell className="tabular text-right">{formatMoney(sum.totalSales)}</TableCell>
                  <TableCell className="tabular text-right">{formatMoney(sum.expectedCash)}</TableCell>
                  <TableCell className="tabular text-right">{formatMoney(s.countedAmount ?? 0)}</TableCell>
                  <TableCell className="text-right">{sum.difference === 0 ? <StatusBadge tone="success">Cuadrada</StatusBadge> : <StatusBadge tone="warning">{formatMoney(sum.difference ?? 0)}</StatusBadge>}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Section>
    </>
  )
}
