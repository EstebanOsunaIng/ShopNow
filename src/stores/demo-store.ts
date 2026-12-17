import { create } from "zustand"
import type { DemoDatabase } from "@/services/demo-database"
import { createDemoDatabase, CURRENT_USER_ID } from "@/mocks"
import { isBackendEnabled } from "@/lib/supabase/config"

/**
 * Dataset shared by every screen.
 * - Demo mode (no Supabase env vars): in-memory mock data, lost on reload.
 * - Backend mode: a client-side cache of the rows the user can read under RLS,
 *   loaded by the route gates (admin, storefront, platform) and refreshed after
 *   every operation. The database stays the source of truth.
 * Justification for Zustand: POS, inventory, orders, storefront and reports
 * must reflect the same operations across routes.
 */
export function emptyDatabase(): DemoDatabase {
  return {
    stores: [], plans: [], subscriptions: [], users: [], categories: [], products: [], variants: [], movements: [],
    suppliers: [], purchases: [], customers: [], sales: [], returns: [], orders: [], cashSessions: [], activity: [], platformAudit: [],
  }
}

interface DemoState {
  db: DemoDatabase
  /** Signed-in user (demo: simulated user switcher) */
  currentUserId: string
  /** What the cache holds in backend mode: "admin:<storeId>", "shop:<slug>" or "platform" */
  scope: string | null
  commit: (patch: Partial<DemoDatabase>) => void
  load: (db: DemoDatabase, scope: string, userId?: string) => void
  setCurrentUser: (id: string) => void
  reset: () => void
}

export const useDemoStore = create<DemoState>()((set) => ({
  db: isBackendEnabled ? emptyDatabase() : createDemoDatabase(),
  currentUserId: isBackendEnabled ? "" : CURRENT_USER_ID,
  scope: null,
  commit: (patch) => set((state) => ({ db: { ...state.db, ...patch } })),
  load: (db, scope, userId) => set((state) => ({ db, scope, currentUserId: userId ?? state.currentUserId })),
  setCurrentUser: (id) => set({ currentUserId: id }),
  reset: () =>
    set(isBackendEnabled ? { db: emptyDatabase(), currentUserId: "", scope: null } : { db: createDemoDatabase(), currentUserId: CURRENT_USER_ID }),
}))

/** Subscribe to one collection (stable reference, safe for useSyncExternalStore). */
export function useCollection<K extends keyof DemoDatabase>(key: K): DemoDatabase[K] {
  return useDemoStore((state) => state.db[key])
}

export function useCurrentUser() {
  const users = useCollection("users")
  const id = useDemoStore((state) => state.currentUserId)
  return users.find((u) => u.id === id) ?? users[0]
}
