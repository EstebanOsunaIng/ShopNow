import type { Metadata } from "next"
import { BusinessSettings } from "@/modules/settings/components/business-settings"

export const metadata: Metadata = { title: "Configuración" }

export default function Page() {
  return <BusinessSettings />
}
