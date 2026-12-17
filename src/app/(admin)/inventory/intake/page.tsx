import type { Metadata } from "next"
import { IntakePage } from "@/modules/inventory/components/intake/intake-page"

export const metadata: Metadata = { title: "Ingreso de prendas" }

export default function Page() {
  return <IntakePage />
}
