import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config"
import type { Database } from "./database.types"

export type Db = SupabaseClient<Database>

export { isBackendEnabled } from "./config"

/**
 * Supabase en el navegador, solo con la clave pública (publishable/anon).
 * La seguridad la imponen RLS y las funciones RPC de la base de datos;
 * aquí nunca se usa la clave service_role.
 *
 * Si las variables no están definidas la app funciona en modo demostración
 * (datos simulados en memoria), igual que el prototipo.
 */
const url = SUPABASE_URL
const key = SUPABASE_ANON_KEY

let sessionClient: Db | null = null
let anonClient: Db | null = null

/** Cliente con la sesión del usuario (panel de la tienda y superadmin). */
export function supabase(): Db {
  if (!url || !key) throw new Error("Supabase no está configurado.")
  sessionClient ??= createClient<Database>(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  return sessionClient
}

/**
 * Cliente sin sesión para la tienda virtual: consulta como visitante anónimo
 * aunque el navegador tenga una sesión del panel abierta.
 */
export function supabaseAnon(): Db {
  if (!url || !key) throw new Error("Supabase no está configurado.")
  anonClient ??= createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "shopnow-anon" } })
  return anonClient
}

const ACTIVE_STORE_KEY = "shopnow.activeStore"

export function getActiveStoreId(): string | null {
  if (typeof window === "undefined") return null
  return window.localStorage.getItem(ACTIVE_STORE_KEY)
}

export function setActiveStoreId(id: string | null) {
  if (id) window.localStorage.setItem(ACTIVE_STORE_KEY, id)
  else window.localStorage.removeItem(ACTIVE_STORE_KEY)
}
