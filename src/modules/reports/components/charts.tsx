"use client"

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatMoney, formatMoneyCompact } from "@/lib/format"
import { cn } from "@/lib/utils"

export interface SeriesDef {
  key: string
  label: string
  /** CSS color, use var(--chart-n) slots in fixed order */
  color: string
}

const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: "var(--muted-foreground)", fontSize: 11 },
} as const

interface TooltipEntry {
  dataKey?: string | number
  name?: string | number
  value?: number | string
  color?: string
}

function MoneyTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipEntry[]; label?: string | number }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      {payload.map((entry) => (
        <p key={String(entry.dataKey)} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-full" style={{ backgroundColor: entry.color }} aria-hidden />
          <span className="flex-1">{entry.name}</span>
          <span className="tabular font-medium text-foreground">{formatMoney(Number(entry.value))}</span>
        </p>
      ))}
    </div>
  )
}

function LegendContent({ series }: { series: SeriesDef[] }) {
  return (
    <ul className="flex flex-wrap justify-end gap-4 pb-2 text-xs text-muted-foreground">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

/** Money over time. All series share one axis (same unit). */
export function TrendChart<T extends object>({ data, series, xKey, height = 260, className }: { data: T[]; series: SeriesDef[]; xKey: string; height?: number; className?: string }) {
  return (
    <div className={cn("w-full", className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.16} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey={xKey} {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} width={64} tickFormatter={(v: number) => formatMoneyCompact(v)} />
          <Tooltip content={<MoneyTooltip />} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} />
          {series.length > 1 ? <Legend verticalAlign="top" content={<LegendContent series={series} />} /> : null}
          {series.map((s) => (
            <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} fill={`url(#fill-${s.key})`} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Grouped vertical bars (e.g. current vs previous period). */
export function GroupedBarChart<T extends object>({ data, series, xKey, height = 260 }: { data: T[]; series: SeriesDef[]; xKey: string; height?: number }) {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey={xKey} {...axisProps} />
          <YAxis {...axisProps} width={64} tickFormatter={(v: number) => formatMoneyCompact(v)} />
          <Tooltip content={<MoneyTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.6 }} />
          {series.length > 1 ? <Legend verticalAlign="top" content={<LegendContent series={series} />} /> : null}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Horizontal bar list in plain HTML: readable labels, value in text ink. */
export function BarList({ items, format = formatMoney, color = "var(--chart-1)", className }: { items: { id: string; label: React.ReactNode; value: number; hint?: React.ReactNode }[]; format?: (v: number) => string; color?: string; className?: string }) {
  const max = Math.max(...items.map((i) => i.value), 1)
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((item) => (
        <li key={item.id} title={`${typeof item.label === "string" ? item.label : ""} ${format(item.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{item.label}</span>
            <span className="tabular shrink-0 font-medium">{format(item.value)}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${(item.value / max) * 100}%`, backgroundColor: color }} />
            </div>
            {item.hint ? <span className="w-24 shrink-0 text-right text-xs whitespace-nowrap text-muted-foreground">{item.hint}</span> : null}
          </div>
        </li>
      ))}
    </ul>
  )
}
