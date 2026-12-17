"use client"

import { useState } from "react"
import { FileSpreadsheet, Shirt } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { cn } from "@/lib/utils"
import { InventoryTabs } from "../inventory-tabs"
import { SingleGarmentForm } from "./single-garment-form"
import { BulkIntake } from "./bulk-intake"

const MODES = [
  { id: "single", label: "Una prenda", icon: Shirt },
  { id: "bulk", label: "Cargue masivo (Excel)", icon: FileSpreadsheet },
] as const

/** Garment intake: one garment with its photo, or many from an Excel file. */
export function IntakePage() {
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("single")
  return (
    <>
      <PageHeader
        title="Ingreso de prendas"
        description="Agrega prendas nuevas con su foto y las unidades por talla. Si la prenda ya existe, las unidades se suman a su inventario."
      />
      <InventoryTabs />
      <div role="tablist" aria-label="Forma de ingreso" className="mb-4 inline-flex rounded-lg border bg-muted/50 p-1">
        {MODES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => setMode(id)}
            className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors", mode === id && "bg-card font-medium text-foreground shadow-xs")}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      {mode === "single" ? <SingleGarmentForm /> : <BulkIntake />}
    </>
  )
}
