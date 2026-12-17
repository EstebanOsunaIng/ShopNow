import type { Metadata } from "next"
import { StorePicker } from "@/modules/auth/components/store-picker"

export const metadata: Metadata = { title: "Elegir tienda" }

export default function SelectStorePage() {
  return <StorePicker />
}
