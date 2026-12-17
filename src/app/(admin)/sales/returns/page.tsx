import type { Metadata } from "next"
import { ReturnsList } from "@/modules/sales/components/returns-list"

export const metadata: Metadata = { title: "Devoluciones" }

export default function ReturnsPage() {
  return <ReturnsList />
}
