"use client"

import { useMemo } from "react"
import { services } from "@/services"
import { useCollection, useDemoStore } from "@/stores/demo-store"
import { DEFAULT_CATEGORY_NAME, nameKey, planDraft, type GarmentDraft, type IntakeResult } from "../domain/garment-intake"

/**
 * Glue between the intake screens and the services: resolves categories
 * (creating the missing ones), plans each garment against the latest data and
 * runs the batch.
 */
export function useGarmentIntake() {
  const products = useCollection("products")
  const variants = useCollection("variants")
  const categories = useCollection("categories")
  const catalog = useMemo(() => ({ products, variants, categories }), [products, variants, categories])

  /** Category id for each requested name ("" = default "General"), creating the ones that do not exist. */
  async function resolveCategories(names: string[]): Promise<Map<string, string>> {
    const ids = new Map<string, string>()
    for (const raw of new Set(names.map((n) => n.trim()))) {
      const name = raw || DEFAULT_CATEGORY_NAME
      const existing = useDemoStore.getState().db.categories.find((c) => nameKey(c.name) === nameKey(name))
      const id = existing?.id ?? (await services.categories.create(name)).id
      ids.set(nameKey(raw), id)
    }
    return ids
  }

  async function submit(drafts: GarmentDraft[], onProgress?: (done: number) => void): Promise<IntakeResult[]> {
    // Plan against the freshest data (categories may have just been created).
    const db = useDemoStore.getState().db
    const taken = new Set(db.products.map((p) => p.sku.toLowerCase()))
    const plans = drafts.map((draft) => planDraft(db, draft, taken))
    return services.inventory.intakeGarments(plans, onProgress)
  }

  return { catalog, categories, resolveCategories, submit }
}
