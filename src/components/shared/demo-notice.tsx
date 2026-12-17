import { FlaskConical } from "lucide-react"
import { cn } from "@/lib/utils"

/** Marks simulated operations, as required during the mockup phase. */
export function DemoNotice({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 rounded-md border border-dashed border-info/30 bg-info-soft/60 px-3 py-2 text-xs text-info", className)}>
      <FlaskConical className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{children ?? "Operación simulada: los cambios viven en memoria y se reinician al recargar la página."}</span>
    </p>
  )
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-dashed border-info/40 bg-info-soft px-2 py-0.5 text-[11px] font-medium text-info", className)}>
      <FlaskConical className="size-3" aria-hidden />
      Demo
    </span>
  )
}
