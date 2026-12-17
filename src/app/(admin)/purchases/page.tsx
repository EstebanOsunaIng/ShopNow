import type { Metadata } from "next"
import { PurchasesList } from "@/modules/purchases/components/purchases-list"

export const metadata: Metadata = { title: "Compras" }

export default function PurchasesPage() {
  return <PurchasesList />
}
