import type { Metadata } from "next"
import { PosView } from "@/modules/sales/components/pos-view"

export const metadata: Metadata = { title: "Punto de venta" }

export default function PosPage() {
  return <PosView />
}
