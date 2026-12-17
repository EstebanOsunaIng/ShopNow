import type { Metadata } from "next"
import { StoresList } from "@/modules/superadmin/components/stores-list"

export const metadata: Metadata = { title: "Tiendas" }

export default function SuperadminStoresPage() {
  return <StoresList />
}
