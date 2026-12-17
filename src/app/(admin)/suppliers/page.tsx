import type { Metadata } from "next"
import { SuppliersList } from "@/modules/purchases/components/suppliers-list"

export const metadata: Metadata = { title: "Proveedores" }

export default function SuppliersPage() {
  return <SuppliersList />
}
