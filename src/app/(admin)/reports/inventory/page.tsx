import type { Metadata } from "next"
import { InventoryReport } from "@/modules/reports/components/inventory-report"

export const metadata: Metadata = { title: "Reporte de inventario" }

export default function Page() {
  return <InventoryReport />
}
