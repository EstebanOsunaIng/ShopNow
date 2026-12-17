/**
 * Formatting helpers. All dates are rendered in the store time zone so that
 * server and client output match (no hydration mismatches).
 */
const TIME_ZONE = "America/Bogota"
const LOCALE = "es-CO"

const currency = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
})

const compactCurrency = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "COP",
  notation: "compact",
  maximumFractionDigits: 1,
})

const number = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const percent = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 1 })

export function formatMoney(value: number): string {
  return currency.format(value)
}

export function formatMoneyCompact(value: number): string {
  return compactCurrency.format(value)
}

export function formatNumber(value: number): string {
  return number.format(value)
}

/** `value` is a ratio (0.25 → 25 %) */
export function formatPercent(value: number): string {
  return percent.format(value)
}

const dateFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, day: "2-digit", month: "short", year: "numeric" })
const shortDateFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, day: "2-digit", month: "short" })
const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
})
const timeFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" })
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" })

export function formatDate(iso: string): string {
  return dateFmt.format(new Date(iso)).replace(/\./g, "")
}

export function formatShortDate(iso: string): string {
  return shortDateFmt.format(new Date(iso)).replace(/\./g, "")
}

export function formatDateTime(iso: string): string {
  return dateTimeFmt.format(new Date(iso)).replace(/\./g, "")
}

export function formatTime(iso: string): string {
  return timeFmt.format(new Date(iso))
}

/** YYYY-MM-DD in store time zone, used for grouping */
export function dayKey(iso: string): string {
  return dayKeyFmt.format(new Date(iso))
}

/** Relative time against a reference instant (defaults to the demo clock) */
export function formatRelative(iso: string, now: string): string {
  const diffMs = new Date(now).getTime() - new Date(iso).getTime()
  const minutes = Math.round(diffMs / 60000)
  if (minutes < 1) return "ahora"
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.round(hours / 24)
  if (days < 30) return `hace ${days} d`
  return formatDate(iso)
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}
