import type { Metadata } from "next"
import { CustomersList } from "@/modules/customers/components/customers-list"

export const metadata: Metadata = { title: "Clientes" }

export default function CustomersPage() {
  return <CustomersList />
}
