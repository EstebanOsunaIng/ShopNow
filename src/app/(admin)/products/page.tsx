import type { Metadata } from "next"
import { ProductsList } from "@/modules/products/components/products-list"

export const metadata: Metadata = { title: "Productos" }

export default function ProductsPage() {
  return <ProductsList />
}
