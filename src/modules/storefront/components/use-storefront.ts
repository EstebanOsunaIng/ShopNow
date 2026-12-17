"use client"

import { useMemo } from "react"
import { useCollection } from "@/stores/demo-store"
import { publicAvailability } from "../domain/catalog"

/** Tenant-scoped storefront data (prototype: filtered in the client; backend: RLS + public views). */
export function useStorefront(slug: string) {
  const stores = useCollection("stores")
  const allProducts = useCollection("products")
  const allVariants = useCollection("variants")
  const allCategories = useCollection("categories")
  const orders = useCollection("orders")

  return useMemo(() => {
    const store = stores.find((s) => s.slug === slug) ?? null
    const storeId = store?.id
    const products = allProducts.filter((p) => p.storeId === storeId && p.status === "active")
    const variants = allVariants.filter((v) => v.storeId === storeId)
    const categories = allCategories.filter((c) => c.storeId === storeId)
    return { store, products, variants, categories, availability: publicAvailability(variants, orders) }
  }, [stores, allProducts, allVariants, allCategories, orders, slug])
}
