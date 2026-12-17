import type { Metadata } from "next"
import { DashboardView } from "@/modules/dashboard/components/dashboard-view"

export const metadata: Metadata = { title: "Resumen" }

export default function DashboardPage() {
  return <DashboardView />
}
