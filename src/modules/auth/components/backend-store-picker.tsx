"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronRight, Loader2, LogOut, Plus, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/shared/field"
import { StoreMonogram } from "@/components/shared/brand"
import { StatusBadge } from "@/components/shared/status-badge"
import { ROLE, STORE_STATUS } from "@/config/labels"
import { setActiveStoreId, supabase } from "@/lib/supabase/client"
import { isPlatformAdmin, loadMemberships, type Membership } from "@/services/supabase/loader"
import { useDemoStore } from "@/stores/demo-store"
import { DomainError } from "@/lib/errors"

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30)
}

type View =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; memberships: Membership[]; platform: boolean }

/** "Elige una tienda" with real memberships; also the onboarding to create the first store. */
export function BackendStorePicker() {
  const router = useRouter()
  const [view, setView] = useState<View>({ kind: "loading" })
  const [creating, setCreating] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const { data } = await supabase().auth.getSession()
        const user = data.session?.user
        if (!user) {
          router.replace("/login")
          return
        }
        const [memberships, platform] = await Promise.all([loadMemberships(user.id), isPlatformAdmin(user.id)])
        const meta = user.user_metadata as { store_name?: string; store_slug?: string }
        if (cancelled) return
        // A platform admin without stores has nothing to pick: their area is /superadmin.
        if (platform && memberships.length === 0) {
          router.replace("/superadmin")
          return
        }
        setName(meta.store_name ?? "")
        setSlug(meta.store_slug ?? slugify(meta.store_name ?? ""))
        setView({ kind: "ready", memberships, platform })
      } catch (error) {
        if (!cancelled) setView({ kind: "error", message: error instanceof DomainError ? error.message : "No pudimos cargar tus tiendas." })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [router])

  function open(storeId: string) {
    setActiveStoreId(storeId)
    useDemoStore.getState().reset()
    router.push("/dashboard")
  }

  async function createStore(e: React.FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return toast.error("Ingresa el nombre de tu tienda.")
    if (!/^[a-z0-9-]{3,30}$/.test(slug)) return toast.error("La dirección debe tener de 3 a 30 letras minúsculas, números o guiones.")
    setCreating(true)
    const { data, error } = await supabase().rpc("create_store", { p_name: name.trim(), p_slug: slug })
    setCreating(false)
    if (error) return toast.error(error.code === "P0001" ? error.message : "No pudimos crear la tienda. Intenta de nuevo.")
    toast.success(`Tienda “${name.trim()}” creada.`, { description: "Tienes 14 días de prueba." })
    open(data)
  }

  async function signOut() {
    await supabase().auth.signOut()
    setActiveStoreId(null)
    useDemoStore.getState().reset()
    router.replace("/login")
  }

  if (view.kind === "loading") {
    return <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 animate-spin" aria-hidden /> Cargando tus tiendas…</p>
  }
  if (view.kind === "error") {
    return (
      <div className="text-center">
        <p className="text-sm text-muted-foreground">{view.message}</p>
        <Button className="mt-4" onClick={() => window.location.reload()}>Reintentar</Button>
      </div>
    )
  }

  const empty = view.memberships.length === 0
  const createForm = (
    <form onSubmit={createStore} className="mt-6 space-y-4 rounded-lg border bg-card p-4" noValidate>
      <Field label="Nombre de la tienda" htmlFor="store-name" required>
        <Input id="store-name" value={name} onChange={(e) => { setName(e.target.value); setSlug(slugify(e.target.value)) }} />
      </Field>
      <Field label="Dirección de tu catálogo" htmlFor="store-slug" hint={`/shop/${slug || "tu-tienda"}`} required>
        <Input id="store-slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} />
      </Field>
      <Button type="submit" className="w-full" disabled={creating}>
        {creating ? <Loader2 className="animate-spin" /> : null}
        Crear tienda
      </Button>
    </form>
  )

  return (
    <div>
      <h1 className="font-display text-3xl font-medium tracking-tight">{empty ? "Crea tu tienda" : "Elige una tienda"}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {empty ? "Tu cuenta está lista. Confirma los datos de tu tienda para empezar (14 días de prueba)." : "Tu cuenta tiene acceso a estas tiendas."}
      </p>
      {empty ? createForm : (
        <ul className="mt-6 space-y-2">
          {view.memberships.map(({ store, role, status }) => {
            const enabled = status === "active"
            return (
              <li key={store.id}>
                <button
                  type="button"
                  disabled={!enabled}
                  onClick={() => open(store.id)}
                  className="flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left shadow-xs transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <StoreMonogram name={store.name} color={store.brandColor} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{store.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[store.city, ROLE[role].label, enabled ? null : "Acceso desactivado"].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <StatusBadge tone={STORE_STATUS[store.status].tone}>{STORE_STATUS[store.status].label}</StatusBadge>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {!empty && !showCreate ? (
        <button type="button" onClick={() => setShowCreate(true)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground hover:bg-muted/40 hover:text-foreground">
          <Plus className="size-4" aria-hidden /> Crear otra tienda
        </button>
      ) : null}
      {!empty && showCreate ? createForm : null}
      <div className="mt-6 flex items-center justify-between text-sm">
        {view.platform ? (
          <Link href="/superadmin" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"><ShieldCheck className="size-4" aria-hidden /> Panel de plataforma</Link>
        ) : <span />}
        <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
          <LogOut className="size-4" aria-hidden /> Cerrar sesión
        </button>
      </div>
    </div>
  )
}
