"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Download, Plus, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { DataTable, type Column } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { StatCard } from "@/components/shared/stat-card"
import { PeriodFilter, periodFromDays, type PeriodValue } from "@/modules/reports/components/period-filter"
import { computeKpis } from "@/modules/reports/domain/analytics"
import { useCollection } from "@/stores/demo-store"
import { useLookups } from "@/hooks/use-lookups"
import { PAYMENT_METHOD, SALE_STATUS } from "@/config/labels"
import { matches } from "@/lib/search"
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format"
import type { PaymentMethod, Sale, SaleStatus } from "@/types/domain"

export function SalesList() {
  const sales = useCollection("sales")
  const returns = useCollection("returns")
  const users = useCollection("users")
  const { customerById, userById } = useLookups()
  const [period, setPeriod] = useState<PeriodValue>(() => periodFromDays("30d"))
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState(ALL)
  const [method, setMethod] = useState(ALL)
  const [seller, setSeller] = useState(ALL)
  const [channel, setChannel] = useState(ALL)

  const rows = useMemo(
    () =>
      sales.filter(
        (s) =>
          s.date >= period.range.from &&
          s.date <= period.range.to &&
          (status === ALL || s.status === status) &&
          (method === ALL || s.paymentMethod === method) &&
          (seller === ALL || s.sellerId === seller) &&
          (channel === ALL || s.channel === channel) &&
          matches(query, s.number, s.customerId ? customerById.get(s.customerId)?.name : "consumidor final", ...s.items.map((i) => i.productName)),
      ),
    [sales, period, status, method, seller, channel, query, customerById],
  )
  const kpis = computeKpis(sales, returns, period.range)

  const columns: Column<Sale>[] = [
    { id: "number", header: "Venta", sortValue: (s) => s.number, cell: (s) => <Link href={`/sales/${s.id}`} className="font-medium text-highlight hover:underline">{s.number}</Link> },
    { id: "date", header: "Fecha", sortValue: (s) => s.date, cell: (s) => <span className="text-muted-foreground">{formatDateTime(s.date)}</span> },
    { id: "customer", header: "Cliente", hideOnMobile: true, cell: (s) => (s.customerId ? customerById.get(s.customerId)?.name : <span className="text-muted-foreground">Consumidor final</span>) },
    { id: "items", header: "Artículos", align: "right", hideOnMobile: true, cell: (s) => s.items.reduce((a, i) => a + i.quantity, 0) },
    { id: "seller", header: "Vendedor", hideOnMobile: true, cell: (s) => <span className="text-muted-foreground">{userById.get(s.sellerId)?.name.split(" ")[0]}</span> },
    { id: "channel", header: "Canal", hideOnMobile: true, cell: (s) => <span className="text-muted-foreground">{s.channel === "pos" ? "Tienda" : "En línea"}</span> },
    { id: "method", header: "Pago", hideOnMobile: true, cell: (s) => PAYMENT_METHOD[s.paymentMethod].label },
    { id: "total", header: "Total", align: "right", sortValue: (s) => s.total, cell: (s) => <span className={s.status === "voided" ? "text-muted-foreground line-through" : "font-medium"}>{formatMoney(s.total)}</span> },
    { id: "status", header: "Estado", cell: (s) => <StatusBadge tone={SALE_STATUS[s.status].tone}>{SALE_STATUS[s.status].label}</StatusBadge> },
  ]

  return (
    <>
      <PageHeader
        title="Ventas"
        description="Historial de ventas en tienda y en línea. Las anulaciones conservan el registro original."
        actions={
          <>
            <Button variant="outline" asChild><Link href="/sales/returns"><RotateCcw /> Devoluciones</Link></Button>
            <Button variant="outline" onClick={() => toast.info("Exportación simulada", { description: `Se generaría un archivo con ${rows.length} ventas. En esta fase no se crean archivos.` })}><Download /> Exportar</Button>
            <Button asChild><Link href="/sales/pos"><Plus /> Nueva venta</Link></Button>
          </>
        }
      />
      <div className="mb-4 flex justify-end"><PeriodFilter value={period} onChange={setPeriod} /></div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ingresos netos" value={formatMoney(kpis.revenue)} hint={kpis.refunds ? `Incluye −${formatMoney(kpis.refunds)} en devoluciones` : "Sin devoluciones"} />
        <StatCard label="Ventas" value={formatNumber(kpis.transactions)} hint="Excluye anuladas" />
        <StatCard label="Ticket promedio" value={formatMoney(kpis.averageTicket)} />
        <StatCard label="Descuentos otorgados" value={formatMoney(kpis.discounts)} />
      </div>
      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:flex-wrap">
        <SearchInput value={query} onChange={setQuery} placeholder="Número, cliente o producto" />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <FilterSelect label="Estado" value={status} onChange={setStatus} allLabel="Todos los estados" options={(Object.keys(SALE_STATUS) as SaleStatus[]).map((s) => ({ value: s, label: SALE_STATUS[s].label }))} className="sm:w-40" />
          <FilterSelect label="Método de pago" value={method} onChange={setMethod} allLabel="Todos los pagos" options={(Object.keys(PAYMENT_METHOD) as PaymentMethod[]).map((m) => ({ value: m, label: PAYMENT_METHOD[m].label }))} className="sm:w-40" />
          <FilterSelect label="Vendedor" value={seller} onChange={setSeller} allLabel="Todo el equipo" options={users.map((u) => ({ value: u.id, label: u.name }))} className="sm:w-40" />
          <FilterSelect label="Canal" value={channel} onChange={setChannel} allLabel="Todos los canales" options={[{ value: "pos", label: "Tienda" }, { value: "online", label: "En línea" }]} className="sm:w-40" />
        </div>
      </div>
      <DataTable rows={rows} columns={columns} getRowId={(s) => s.id} rowHref={(s) => `/sales/${s.id}`} initialSort={{ id: "date", desc: true }} pageSize={12} />
    </>
  )
}
