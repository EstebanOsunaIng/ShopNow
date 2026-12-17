import type { Metadata } from "next"
import { SalesReport } from "@/modules/reports/components/sales-report"

export const metadata: Metadata = { title: "Reporte de ventas" }

export default function Page() {
  return <SalesReport />
}
