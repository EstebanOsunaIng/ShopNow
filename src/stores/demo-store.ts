import { create } from "zustand"
import type { DemoDatabase } from "@/services/demo-database"
import { createDemoDatabase, CURRENT_USER_ID } from "@/mocks"

/**
 * In-memory dataset shared by every screen during the mockup phase.
 * Justification for Zustand: POS, inventory, orders, storefront and reports
 * must reflect the same simulated operations across routes.
 * Changes are lost on page reload (by design: nothing is persisted).
 */
interface DemoState {
  db: DemoDatabase
  /** Demo session: which store user is "logged in" in the admin panel */
  currentUserId: string
  commit: (patch: Partial<DemoDatabase>) => void
  setCurrentUser: (id: string) => void
  reset: () => void
}

export const useDemoStore = create<DemoState>()((set) => ({
  db: createDemoDatabase(),
  currentUserId: CURRENT_USER_ID,
  commit: (patch) => set((state) => ({ db: { ...state.db, ...patch } })),
  setCurrentUser: (id) => set({ currentUserId: id }),
  reset: () => set({ db: createDemoDatabase(), currentUserId: CURRENT_USER_ID }),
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
