import { setActiveStoreId } from "@/lib/supabase/client"
import { isPlatformAdmin, loadMemberships } from "@/services/supabase/loader"
import { useDemoStore } from "@/stores/demo-store"

/**
 * Where a signed-in user lands by role:
 * - platform admins → /superadmin
 * - owner/staff of exactly one active store → that store's /dashboard
 * - several stores (or none yet) → /select-store
 * Access itself is enforced by the route gates and by RLS in the database.
 */
export async function homeRouteFor(userId: string): Promise<string> {
  const [platform, memberships] = await Promise.all([isPlatformAdmin(userId), loadMemberships(userId)])
  if (platform) return "/superadmin"
  const active = memberships.filter((m) => m.status === "active")
  if (active.length === 1) {
    setActiveStoreId(active[0].storeId)
    useDemoStore.getState().reset()
    return "/dashboard"
  }
  return "/select-store"
}
