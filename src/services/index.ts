import type { Services } from "./contracts"
import type { DemoDatabase } from "./demo-database"
import { useDemoStore } from "@/stores/demo-store"
import * as commerce from "./mock/commerce"
import * as admin from "./mock/admin"
import { intakeGarment } from "./mock/intake"
import { DomainError } from "@/lib/errors"
import { isBackendEnabled } from "@/lib/supabase/config"
import { supabaseServices } from "./supabase/adapter"

/** Simulated network latency so loading states are visible in the demo. */
const LATENCY_MS = 450

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function run<T>(mutation: (db: DemoDatabase) => commerce.MutationResult<T>): Promise<T> {
  await wait(LATENCY_MS)
  const { db, commit } = useDemoStore.getState()
  const { patch, result } = mutation(db)
  commit(patch)
  return result
}

const userId = () => useDemoStore.getState().currentUserId
const storeId = () => useDemoStore.getState().db.stores[0].id

/** Mock adapter: in-memory demo data (used when Supabase is not configured). */
const mockServices: Services = {
  products: {
    save: (input, id) => run((db) => commerce.saveProduct(db, input, id, userId())),
    setStatus: async (id, status) => void (await run((db) => commerce.setProductStatus(db, id, status))),
    updatePhotos: async (id, changes) => {
      const urls = changes.add.map((file) => URL.createObjectURL(file))
      await run((db) => ({
        patch: {
          products: db.products.map((p) => {
            if (p.id !== id) return p
            const kept = p.images.filter((img) => !changes.remove.includes(img.id))
            const photos = kept.filter((img) => img.url)
            const added = urls.map((url) => ({ id: `img_${Math.random().toString(36).slice(2, 10)}`, tone: p.images[0]?.tone ?? "#d8cfc4", label: p.name, url }))
            return { ...p, images: [...photos, ...added, ...kept.filter((img) => !img.url)] }
          }),
        },
        result: null,
      }))
    },
  },
  categories: {
    create: (name) => run((db) => admin.createCategory(db, name)),
  },
  inventory: {
    registerMovement: (input) => run((db) => commerce.registerManualMovement(db, input)),
    intakeGarments: async (plans, onProgress) => {
      const results = []
      for (const [index, plan] of plans.entries()) {
        await wait(Math.min(LATENCY_MS, 120))
        const { db, commit } = useDemoStore.getState()
        try {
          const photoUrl = plan.photo ? URL.createObjectURL(plan.photo) : null
          const { patch, result } = intakeGarment(db, plan, userId(), photoUrl)
          commit(patch)
          results.push(result)
        } catch (error) {
          results.push({ key: plan.key, name: plan.name, ok: false, units: plan.units, error: error instanceof DomainError ? error.message : "Error inesperado." })
        }
        onProgress?.(index + 1)
      }
      return results
    },
  },
  sales: {
    create: (input) => run((db) => commerce.createSale(db, input)),
    void: (saleId, reason) => run((db) => commerce.voidSale(db, saleId, reason, userId())),
    createReturn: (input) => run((db) => commerce.createReturn(db, { ...input, userId: userId() })),
  },
  cash: {
    open: async (amount) => void (await run((db) => commerce.openCashSession(db, amount, userId()))),
    addMovement: async (input) => void (await run((db) => commerce.addCashMovement(db, { ...input, userId: userId() }))),
    close: async (counted) => void (await run((db) => commerce.closeCashSession(db, counted, userId()))),
  },
  orders: {
    transition: (orderId, to, note) => run((db) => commerce.transitionOrder(db, orderId, to, note, userId())),
    place: (input) => run((db) => commerce.placeOrder(db, input)),
  },
  purchases: {
    create: (input) => run((db) => commerce.createPurchase(db, input)),
    receive: (id, quantities, note) => run((db) => commerce.receivePurchase(db, id, quantities, note, userId())),
    setStatus: async (id, status) => void (await run((db) => commerce.setPurchaseStatus(db, id, status))),
    saveSupplier: (input, id) => run((db) => admin.saveSupplier(db, input, id)),
  },
  customers: {
    save: (input, id) => run((db) => admin.saveCustomer(db, input, id)),
  },
  settings: {
    updateStore: async (input) => void (await run((db) => admin.updateStoreProfile(db, storeId(), input))),
    inviteUser: (input) => run((db) => admin.inviteUser(db, input)),
    updateUser: async (id, changes) => void (await run((db) => admin.updateUser(db, id, changes))),
  },
  platform: {
    setStoreStatus: async (id, status, reason) => void (await run((db) => admin.setStoreStatus(db, id, status, reason))),
  },
}

/** Supabase adapter when NEXT_PUBLIC_SUPABASE_* are set; otherwise the demo. */
export const services: Services = isBackendEnabled ? supabaseServices : mockServices
