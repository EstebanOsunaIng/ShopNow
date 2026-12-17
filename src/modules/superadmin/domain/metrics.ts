import type { Plan, Store, Subscription } from "@/types/domain"
import { DEMO_NOW } from "@/lib/demo-clock"

/** Subscriptions that generate recurring revenue right now. */
export function isBillable(sub: Subscription): boolean {
  return sub.status === "active" || sub.status === "past_due"
}

export function computeMrr(subscriptions: Subscription[]): number {
  return subscriptions.filter(isBillable).reduce((acc, s) => acc + s.amount, 0)
}

export interface PlatformKpis {
  totalStores: number
  activeStores: number
  trialStores: number
  suspendedStores: number
  mrr: number
  gmv30d: number
  orders30d: number
  pastDue: number
}

/** Aggregates only: the platform never reads individual sales or customers. */
export function computePlatformKpis(stores: Store[], subscriptions: Subscription[]): PlatformKpis {
  return {
    totalStores: stores.length,
    activeStores: stores.filter((s) => s.status === "active").length,
    trialStores: stores.filter((s) => s.status === "trial").length,
    suspendedStores: stores.filter((s) => s.status === "suspended").length,
    mrr: computeMrr(subscriptions),
    gmv30d: stores.reduce((acc, s) => acc + s.metrics.monthlyGMV, 0),
    orders30d: stores.reduce((acc, s) => acc + s.metrics.orders30d, 0),
    pastDue: subscriptions.filter((s) => s.status === "past_due").length,
  }
}

const MONTH = new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "America/Bogota" })

/**
 * MRR at the end of each of the last `months` months, derived from each
 * subscription's start and period end (no invented history).
 */
export function mrrHistory(subscriptions: Subscription[], months = 6): { month: string; mrr: number }[] {
  const now = new Date(DEMO_NOW)
  const points: { month: string; mrr: number }[] = []
  for (let i = months - 1; i >= 0; i--) {
    const end = i === 0 ? now : new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59)
    const iso = end.toISOString()
    const mrr = subscriptions
      .filter((s) => s.status !== "trialing" && s.startedAt <= iso && (s.status !== "canceled" || s.currentPeriodEnd > iso))
      .reduce((acc, s) => acc + s.amount, 0)
    const label = MONTH.format(end).replace(".", "")
    points.push({ month: label.charAt(0).toUpperCase() + label.slice(1), mrr })
  }
  return points
}

export function storesByPlan(stores: Store[], plans: Plan[]) {
  return plans.map((plan) => ({ plan, count: stores.filter((s) => s.planId === plan.id).length }))
}

export function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - new Date(DEMO_NOW).getTime()) / 86_400_000)
}
