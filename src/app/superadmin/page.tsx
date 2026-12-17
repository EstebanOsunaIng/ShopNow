import type { Metadata } from "next"
import { PlatformOverview } from "@/modules/superadmin/components/platform-overview"

export const metadata: Metadata = { title: "Resumen" }

export default function SuperadminPage() {
  return <PlatformOverview />
}
