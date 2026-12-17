/** Variables públicas de Supabase. Sin ellas la app corre en modo demostración. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""

/** true cuando la app usa la base de datos real (Supabase) en vez de datos simulados. */
export const isBackendEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
