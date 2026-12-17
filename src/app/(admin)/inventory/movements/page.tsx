import type { Metadata } from "next"
import { MovementsHistory } from "@/modules/inventory/components/movements-history"

export const metadata: Metadata = { title: "Movimientos de inventario" }

export default function MovementsPage() {
  return <MovementsHistory />
}
