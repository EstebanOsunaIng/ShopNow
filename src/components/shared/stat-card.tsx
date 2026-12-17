import type { LucideIcon } from "lucide-react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"

interface StatCardProps {
  label: string
  value: string
  icon?: LucideIcon
  /** Ratio vs previous period, e.g. 0.12 = +12 % */
  delta?: number | null
  hint?: React.ReactNode
  className?: string
  emphasis?: "default" | "muted"
}

export function StatCard({ label, value, icon: Icon, delta, hint, className, emphasis = "default" }: StatCardProps) {
  const positive = (delta ?? 0) >= 0
  return (
    <div className={cn("rounded-lg border bg-card p-4 shadow-xs", emphasis === "muted" && "bg-muted/40", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {Icon ? <Icon className="size-4 text-muted-foreground" aria-hidden /> : null}
      </div>
      <p className="tabular mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      <div className="mt-1 flex min-h-5 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        {delta !== undefined && delta !== null ? (
          <span className={cn("inline-flex items-center gap-0.5 font-medium", positive ? "text-success" : "text-danger")}>
            {positive ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
            {formatPercent(Math.abs(delta))}
          </span>
        ) : null}
        {hint ? <span>{hint}</span> : null}
      </div>
    </div>
  )
}
