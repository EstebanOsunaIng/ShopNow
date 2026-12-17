import type { Metadata } from "next"
import { ReportsOverview } from "@/modules/reports/components/reports-overview"

export const metadata: Metadata = { title: "Reportes" }

export default function Page() {
  return <ReportsOverview />
}
