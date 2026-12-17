import type { Metadata } from "next"
import { MovementPage } from "@/modules/inventory/components/movement-page"

export const metadata: Metadata = { title: "Ajustes de inventario" }

export default function Page() {
  return <MovementPage type="adjustment" />
}
