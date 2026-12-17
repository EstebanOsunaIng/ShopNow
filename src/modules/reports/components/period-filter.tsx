"use client"

import { useState } from "react"
import { CalendarRange } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { PERIODS, rangeForDays, type DateRange, type PeriodId } from "../domain/analytics"
import { dayKey, formatShortDate } from "@/lib/format"
import { cn } from "@/lib/utils"

export interface PeriodValue {
  id: PeriodId
  range: DateRange
}

export function periodFromDays(id: Exclude<PeriodId, "custom">): PeriodValue {
  const preset = PERIODS.find((p) => p.id === id)!
  return { id, range: rangeForDays(preset.days) }
}

/** Segmented period selector with a custom date range popover. */
export function PeriodFilter({ value, onChange, className }: { value: PeriodValue; onChange: (value: PeriodValue) => void; className?: string }) {
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(dayKey(value.range.from))
  const [to, setTo] = useState(dayKey(value.range.to))
  const invalid = !from || !to || from > to

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div role="group" aria-label="Periodo" className="inline-flex rounded-md border bg-card p-0.5 shadow-xs">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={value.id === p.id}
            onClick={() => onChange(periodFromDays(p.id))}
            className={cn(
              "rounded px-2.5 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              value.id === p.id && "bg-accent font-medium text-accent-foreground",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant={value.id === "custom" ? "secondary" : "outline"} size="sm" className="h-8">
            <CalendarRange />
            {value.id === "custom" ? `${formatShortDate(value.range.from)} – ${formatShortDate(value.range.to)}` : "Personalizado"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (invalid) return
              onChange({ id: "custom", range: { from: new Date(`${from}T00:00:00-05:00`).toISOString(), to: new Date(`${to}T23:59:00-05:00`).toISOString() } })
              setOpen(false)
            }}
          >
            <p className="text-sm font-medium">Periodo personalizado</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="range-from" className="text-xs">Desde</Label>
                <Input id="range-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="range-to" className="text-xs">Hasta</Label>
                <Input id="range-to" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
            {invalid ? <p className="text-xs text-danger">La fecha inicial debe ser anterior a la final.</p> : null}
            <Button type="submit" size="sm" className="w-full" disabled={invalid}>Aplicar</Button>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  )
}
