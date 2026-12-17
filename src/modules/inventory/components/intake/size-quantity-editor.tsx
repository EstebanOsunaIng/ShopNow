"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { normalizeSize, QUICK_SIZES, sortSizes } from "../../domain/garment-intake"

export interface SizeRow {
  size: string
  /** Raw input so the field can be empty while typing. */
  quantity: string
}

interface Props {
  value: SizeRow[]
  onChange: (rows: SizeRow[]) => void
  /** Current stock per size of the matched existing product, if any. */
  currentStock?: Map<string, number>
  invalid?: boolean
}

/** Sizes with their units: quick buttons for the usual sizes plus free text for any other. */
export function SizeQuantityEditor({ value, onChange, currentStock, invalid }: Props) {
  const [other, setOther] = useState("")
  const has = (size: string) => value.some((r) => r.size === size)

  function add(raw: string) {
    const size = normalizeSize(raw)
    if (!size || has(size)) return
    onChange(sortSizes([...value, { size, quantity: "" }]))
    // Focus the new quantity field so the person can type right away.
    requestAnimationFrame(() => document.getElementById(`qty-${size}`)?.focus())
  }

  function addOther() {
    add(other)
    setOther("")
  }

  function toggle(size: string) {
    if (has(size)) onChange(value.filter((r) => r.size !== size))
    else add(size)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Tallas">
        {QUICK_SIZES.map((size) => (
          <button
            key={size}
            type="button"
            aria-pressed={has(size)}
            onClick={() => toggle(size)}
            className={cn("h-8 min-w-10 rounded-md border px-2.5 text-sm transition-colors hover:bg-muted", has(size) && "border-primary bg-accent font-medium text-accent-foreground")}
          >
            {size}
          </button>
        ))}
        {/* Not a nested <form>: this editor lives inside the garment form. */}
        <div className="flex items-center gap-1">
          <Input
            value={other}
            onChange={(e) => setOther(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return
              e.preventDefault()
              addOther()
            }}
            placeholder="Otra (8, 10…)"
            aria-label="Otra talla"
            className="h-8 w-28"
            maxLength={20}
          />
          <Button type="button" variant="outline" size="icon-sm" aria-label="Agregar talla" disabled={!other.trim()} onClick={addOther}><Plus /></Button>
        </div>
      </div>

      {value.length === 0 ? (
        <p className={cn("rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground", invalid && "border-danger/40 text-danger")}>
          Elige las tallas que vas a ingresar.
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {value.map((row, index) => {
            const stock = currentStock?.get(row.size.toLowerCase())
            const n = Number(row.quantity)
            const bad = row.quantity !== "" && (!Number.isInteger(n) || n <= 0)
            return (
              <li key={row.size} className="flex items-center gap-3 px-3 py-2">
                <span className="w-14 text-sm font-medium">{row.size}</span>
                <Input
                  id={`qty-${row.size}`}
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  placeholder="0"
                  aria-label={`Unidades talla ${row.size}`}
                  aria-invalid={bad || (invalid && row.quantity === "") ? true : undefined}
                  value={row.quantity}
                  onChange={(e) => onChange(value.map((r, i) => (i === index ? { ...r, quantity: e.target.value } : r)))}
                  className="w-24"
                />
                <span className="flex-1 text-xs text-muted-foreground">
                  {stock !== undefined ? `Hay ${stock} · quedarán ${stock + (Number.isFinite(n) && n > 0 ? n : 0)}` : "Talla nueva"}
                </span>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => onChange(value.filter((_, i) => i !== index))} aria-label={`Quitar talla ${row.size}`}><Trash2 /></Button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Converts the editor rows to domain sizes (invalid quantities become NaN so validation reports them). */
export function rowsToSizes(rows: SizeRow[]) {
  return rows.map((r) => ({ size: r.size, quantity: r.quantity === "" ? NaN : Number(r.quantity) }))
}
