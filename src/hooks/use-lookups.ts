"use client"

import { useMemo } from "react"
import type { Category, Customer, Product, StoreUser, Supplier, Variant } from "@/types/domain"
import { useCollection } from "@/stores/demo-store"
import { reservedByVariant } from "@/modules/inventory/domain/stock"

function indexBy<T extends { id: string }>(list: T[]): Map<string, T> {
  return new Map(list.map((item) => [item.id, item]))
}

/** Memoised id → entity maps shared by many screens. */
export function useLookups() {
  const products = useCollection("products")
  const variants = useCollection("variants")
  const categories = useCollection("categories")
  const customers = useCollection("customers")
  const users = useCollection("users")
  const suppliers = useCollection("suppliers")
  const orders = useCollection("orders")

  return useMemo(() => {
    const variantsByProduct = new Map<string, Variant[]>()
    for (const v of variants) {
      const list = variantsByProduct.get(v.productId) ?? []
      list.push(v)
      variantsByProduct.set(v.productId, list)
    }
    return {
      productById: indexBy<Product>(products),
      variantById: indexBy<Variant>(variants),
      categoryById: indexBy<Category>(categories),
      customerById: indexBy<Customer>(customers),
      userById: indexBy<StoreUser>(users),
      supplierById: indexBy<Supplier>(suppliers),
      variantsByProduct,
      reserved: reservedByVariant(orders),
    }
  }, [products, variants, categories, customers, users, suppliers, orders])
}
