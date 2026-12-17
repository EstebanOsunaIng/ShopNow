import type { Metadata } from "next"
import { StockOverview } from "@/modules/inventory/components/stock-overview"

export const metadata: Metadata = { title: "Inventario" }

export default function InventoryPage() {
  return <StockOverview />
}
