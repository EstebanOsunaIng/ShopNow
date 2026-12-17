import type { Metadata } from "next"
import { MovementPage } from "@/modules/inventory/components/movement-page"

export const metadata: Metadata = { title: "Entradas de inventario" }

export default function Page() {
  return <MovementPage type="entry" />
}
