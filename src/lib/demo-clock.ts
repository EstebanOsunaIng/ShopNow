import { isBackendEnabled } from "@/lib/supabase/config"

/**
 * Fixed "now" for the demo dataset. Using a constant keeps server and client
 * renders identical and makes the mock history stable across reloads.
 * With the real backend (Supabase) it is the real time when the app loaded:
 * those screens only render on the client after the data arrives.
 */
export const DEMO_NOW = isBackendEnabled ? new Date().toISOString() : "2026-12-16T18:30:00-05:00"

export function daysAgo(days: number, hour = 12, minute = 0): string {
  const base = new Date(DEMO_NOW)
  base.setUTCDate(base.getUTCDate() - days)
  // Hours are expressed in store local time (UTC-5)
  base.setUTCHours(hour + 5, minute, 0, 0)
  return base.toISOString()
}

const LOADED_AT = Date.now()

/**
 * Current instant for records created during the demo session: the demo clock
 * advances from DEMO_NOW at real speed, so new sales land in "today".
 */
export function nowIso(): string {
  return new Date(new Date(DEMO_NOW).getTime() + (Date.now() - LOADED_AT)).toISOString()
}

let counter = 0
/** Client-side id generator for records created during the demo. */
export function demoId(prefix: string): string {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter}`
}
