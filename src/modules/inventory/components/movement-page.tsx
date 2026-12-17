"use client"

import { useMemo } from "react"
import Link from "next/link"
import { Shirt } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { useCollection } from "@/stores/demo-store"
import { InventoryTabs } from "./inventory-tabs"
import { MovementForm } from "./movement-form"
import { MovementsTable } from "./movements-table"
import type { MovementType } from "@/types/domain"

const CONFIG = {
  entry: { title: "Entradas de inventario", description: "Ingresos de mercancía que no provienen de una orden de compra.", types: ["entry", "purchase", "return"] as MovementType[] },
  exit: { title: "Salidas de inventario", description: "Retiros por daño, préstamo, obsequio o pérdida. No se permiten salidas mayores al stock.", types: ["exit", "damage"] as MovementType[] },
  adjustment: { title: "Ajustes de inventario", description: "Correcciones tras un conteo físico. Cada ajuste conserva el saldo anterior y el usuario que lo hizo.", types: ["adjustment"] as MovementType[] },
}

export function MovementPage({ type }: { type: keyof typeof CONFIG }) {
  const movements = useCollection("movements")
  const config = CONFIG[type]
  const recent = useMemo(() => movements.filter((m) => config.types.includes(m.type)), [movements, config.types])
  return (
    <>
      <PageHeader title={config.title} description={config.description} />
      <InventoryTabs />
      {type === "entry" ? (
        <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-dashed px-4 py-3 text-sm">
          <Shirt className="size-4 text-muted-foreground" aria-hidden />
          <span>¿Llegaron prendas nuevas? Ingrésalas con foto, nombre y tallas, o súbelas desde Excel.</span>
          <Link href="/inventory/intake" className="font-medium text-highlight hover:underline">Ir a Ingreso de prendas</Link>
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[440px_minmax(0,1fr)]">
        <MovementForm type={type} />
        <div>
          <Section title="Registros recientes" description={`${recent.length} movimientos de este tipo`} flush className="border-0 bg-transparent shadow-none">
            <MovementsTable rows={recent} pageSize={8} emptyTitle="Aún no hay registros" />
          </Section>
        </div>
      </div>
    </>
  )
}
