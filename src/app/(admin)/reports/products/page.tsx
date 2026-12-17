import type { Metadata } from "next"
import { ProductsReport } from "@/modules/reports/components/products-report"

export const metadata: Metadata = { title: "Reporte de productos" }

export default function Page() {
  return <ProductsReport />
}
