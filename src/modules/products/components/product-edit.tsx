"use client"

import { useCollection } from "@/stores/demo-store"
import { NotFoundState } from "@/components/shared/not-found-state"
import { sortBySize } from "../domain/variants"
import { ProductForm } from "./product-form"

export function ProductEdit({ id }: { id: string }) {
  const products = useCollection("products")
  const variants = useCollection("variants")
  const product = products.find((p) => p.id === id)
  if (!product) return <NotFoundState title="Producto no encontrado" backHref="/products" backLabel="Ver productos" />
  return <ProductForm key={product.id} product={product} variants={sortBySize(variants.filter((v) => v.productId === id))} />
}
