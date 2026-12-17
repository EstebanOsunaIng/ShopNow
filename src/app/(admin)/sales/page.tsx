import type { Metadata } from "next"
import { SalesList } from "@/modules/sales/components/sales-list"

export const metadata: Metadata = { title: "Ventas" }

export default function SalesPage() {
  return <SalesList />
}
