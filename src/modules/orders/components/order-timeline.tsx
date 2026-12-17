import { Check, X } from "lucide-react"
import { ORDER_FLOW, ORDER_STATUS } from "@/config/labels"
import { formatDateTime } from "@/lib/format"
import type { Order, StoreUser } from "@/types/domain"
import { cn } from "@/lib/utils"

/** Vertical status timeline: completed steps with date, pending steps greyed out. */
export function OrderTimeline({ order, users }: { order: Order; users: Map<string, StoreUser> }) {
  const flow = ORDER_FLOW.filter((s) => !(order.deliveryMethod === "pickup" && s === "shipped"))
  const steps = order.status === "cancelled" ? order.history.map((h) => h.status) : flow
  return (
    <ol className="relative space-y-5">
      {steps.map((status, index) => {
        const entry = [...order.history].reverse().find((h) => h.status === status)
        const done = Boolean(entry)
        const cancelled = status === "cancelled"
        const current = status === order.status
        return (
          <li key={`${status}-${index}`} className="relative flex gap-3">
            {index < steps.length - 1 ? <span className={cn("absolute top-6 left-[11px] h-[calc(100%-4px)] w-px", done ? "bg-primary/40" : "bg-border")} aria-hidden /> : null}
            <span className={cn("relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px]", cancelled ? "border-danger bg-danger text-white" : done ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground")}>
              {cancelled ? <X className="size-3.5" /> : done ? <Check className="size-3.5" /> : index + 1}
            </span>
            <div className="min-w-0 pb-1">
              <p className={cn("text-sm", current ? "font-semibold" : done ? "font-medium" : "text-muted-foreground")}>{ORDER_STATUS[status].label}</p>
              {entry ? (
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(entry.date)}{entry.userId ? ` · ${users.get(entry.userId)?.name ?? ""}` : " · Cliente"}
                  {entry.note ? <span className="mt-0.5 block text-foreground/80">“{entry.note}”</span> : null}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Pendiente</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
