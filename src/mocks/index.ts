import type { DemoDatabase } from "@/services/demo-database"
import { daysAgo } from "@/lib/demo-clock"
import { buildActivity } from "./activity"
import { categories, products, variants } from "./catalog"
import { customers, suppliers, users } from "./people"
import { plans, platformAudit, platformStores, subscriptions } from "./platform"
import { cashSessions, movements, orders, purchases, returns, sales } from "./transactions"
import { DEMO_STORE_ID } from "./ids"

export { DEMO_STORE_ID, DEMO_STORE_SLUG } from "./ids"
export { CURRENT_USER_ID } from "./people"

/** Builds a fresh copy of the demo dataset. */
export function createDemoDatabase(): DemoDatabase {
  const since = daysAgo(30, 0)
  const recentSales = sales.filter((s) => s.storeId === DEMO_STORE_ID && s.status !== "voided" && s.date >= since)
  const stores = platformStores.map((store) =>
    store.id === DEMO_STORE_ID
      ? {
          ...store,
          metrics: {
            monthlyGMV: recentSales.reduce((acc, s) => acc + s.total, 0),
            orders30d: recentSales.length + orders.filter((o) => o.date >= since).length,
            activeProducts: products.filter((p) => p.status === "active").length,
            users: users.length,
          },
        }
      : store,
  )
  return structuredClone({
    stores,
    plans,
    subscriptions,
    users,
    categories,
    products,
    variants,
    movements,
    suppliers,
    purchases,
    customers,
    sales,
    returns,
    orders,
    cashSessions,
    activity: buildActivity(),
    platformAudit,
  })
}
