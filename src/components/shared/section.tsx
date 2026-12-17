import { cn } from "@/lib/utils"

interface SectionProps {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
  /** Removes body padding (for tables/lists that touch the edges) */
  flush?: boolean
}

/** Bordered content block with an optional header. Lighter than a full Card. */
export function Section({ title, description, action, children, className, bodyClassName, flush }: SectionProps) {
  return (
    <section className={cn("rounded-lg border bg-card shadow-xs", className)}>
      {title || action ? (
        <header className="flex items-start justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            {title ? <h2 className="text-sm font-semibold">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className={cn(!flush && "p-4", bodyClassName)}>{children}</div>
    </section>
  )
}
