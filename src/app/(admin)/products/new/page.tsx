import type { Metadata } from "next"
import { ProductForm } from "@/modules/products/components/product-form"

export const metadata: Metadata = { title: "Nuevo producto" }

export default function NewProductPage() {
  return <ProductForm />
}
