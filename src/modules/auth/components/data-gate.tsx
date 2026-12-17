"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { AlertTriangle, Loader2, ShieldOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import { useDemoStore } from "@/stores/demo-store"
import { getActiveStoreId, isBackendEnabled, setActiveStoreId, supabase } from "@/lib/supabase/client"
import { isPlatformAdmin, loadAdminDatabase, loadPlatformDatabase, loadStorefrontDatabase } from "@/services/supabase/loader"
import { DomainError } from "@/lib/errors"

/**
 * Route gates for the real backend. In demo mode they render the children
 * untouched. With Supabase configured they check the session, load the
 * data the user can read (RLS) into the client cache and only then render.
 */

type Status = { kind: "loading" } | { kind: "ready" } | { kind: "error"; message: string } | { kind: "forbidden" }

function FullScreen({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center bg-background p-6">{children}</div>
}

function Loading({ label }: { label: string }) {
  return (
    <FullScreen>
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> {label}
      </p>
    </FullScreen>
  )
}

function messageOf(error: unknown): string {
  if (error instanceof DomainError) return error.message
  console.error(error)
  return "No se pudieron cargar los datos. Revisa tu conexión e intenta de nuevo."
}

/** Redirects to /login when the session ends (logout in another tab, expired refresh token). */
function useSignedOutRedirect(onSignedOut: () => void) {
  const router = useRouter()
  useEffect(() => {
    const { data } = supabase().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        // Hide the screens first; the login page clears the cache.
        onSignedOut()
        router.replace("/login")
      }
    })
    return () => data.subscription.unsubscribe()
  }, [onSignedOut, router])
}

const LOADING: Status = { kind: "loading" }

export function AdminGate({ children }: { children: React.ReactNode }) {
  if (!isBackendEnabled) return <>{children}</>
  return <AdminGateInner>{children}</AdminGateInner>
}

function AdminGateInner({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [status, setStatus] = useState<Status>(LOADING)
  useSignedOutRedirect(useCallback(() => setStatus(LOADING), []))

  const [attempt, setAttempt] = useState(0)
  const [next] = useState(pathname)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const { data } = await supabase().auth.getSession()
        const user = data.session?.user
        if (!user) {
          router.replace(`/login?next=${encodeURIComponent(next)}`)
          return
        }
        const storeId = getActiveStoreId()
        if (!storeId) {
          router.replace("/select-store")
          return
        }
        const scope = `admin:${storeId}`
        const current = useDemoStore.getState()
        if (current.scope !== scope || current.currentUserId !== user.id) {
          const db = await loadAdminDatabase(storeId)
          if (!db.users.some((u) => u.id === user.id && u.status === "active")) {
            setActiveStoreId(null)
            router.replace("/select-store")
            return
          }
          useDemoStore.getState().load(db, scope, user.id)
        }
        if (!cancelled) setStatus({ kind: "ready" })
      } catch (error) {
        if (!cancelled) setStatus({ kind: "error", message: messageOf(error) })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [router, next, attempt])

  function retry() {
    setStatus({ kind: "loading" })
    setAttempt((n) => n + 1)
  }

  if (status.kind === "loading") return <Loading label="Cargando tu tienda…" />
  if (status.kind === "error") {
    return (
      <FullScreen>
        <EmptyState
          icon={AlertTriangle}
          title="No pudimos abrir la tienda"
          description={status.message}
          action={
            <div className="flex gap-2">
              <Button onClick={retry}>Reintentar</Button>
              <Button variant="outline" asChild><Link href="/select-store">Cambiar de tienda</Link></Button>
            </div>
          }
        />
      </FullScreen>
    )
  }
  return <>{children}</>
}

export function PlatformGate({ children }: { children: React.ReactNode }) {
  if (!isBackendEnabled) return <>{children}</>
  return <PlatformGateInner>{children}</PlatformGateInner>
}

function PlatformGateInner({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [status, setStatus] = useState<Status>(LOADING)
  useSignedOutRedirect(useCallback(() => setStatus(LOADING), []))

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const { data } = await supabase().auth.getSession()
        const user = data.session?.user
        if (!user) {
          router.replace("/login?next=/superadmin")
          return
        }
        if (!(await isPlatformAdmin(user.id))) {
          if (!cancelled) setStatus({ kind: "forbidden" })
          return
        }
        if (useDemoStore.getState().scope !== "platform") {
          const db = await loadPlatformDatabase()
          useDemoStore.getState().load(db, "platform", user.id)
        }
        if (!cancelled) setStatus({ kind: "ready" })
      } catch (error) {
        if (!cancelled) setStatus({ kind: "error", message: messageOf(error) })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [router])

  if (status.kind === "loading") return <Loading label="Cargando la plataforma…" />
  if (status.kind === "forbidden" || status.kind === "error") {
    return (
      <FullScreen>
        <EmptyState
          icon={ShieldOff}
          title={status.kind === "forbidden" ? "Sin acceso al panel de plataforma" : "No pudimos cargar la plataforma"}
          description={status.kind === "forbidden" ? "Tu cuenta no es administradora de la plataforma." : status.message}
          action={<Button variant="outline" asChild><Link href="/select-store">Volver a mis tiendas</Link></Button>}
        />
      </FullScreen>
    )
  }
  return <>{children}</>
}

export function StorefrontGate({ slug, children }: { slug: string; children: React.ReactNode }) {
  if (!isBackendEnabled) return <>{children}</>
  return <StorefrontGateInner slug={slug}>{children}</StorefrontGateInner>
}

function StorefrontGateInner({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>({ kind: "loading" })

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const scope = `shop:${slug}`
        if (useDemoStore.getState().scope !== scope) {
          const db = await loadStorefrontDatabase(slug)
          useDemoStore.getState().load(db, scope)
        }
        if (!cancelled) setStatus({ kind: "ready" })
      } catch (error) {
        if (!cancelled) setStatus({ kind: "error", message: messageOf(error) })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [slug, attempt])

  function retry() {
    setStatus({ kind: "loading" })
    setAttempt((n) => n + 1)
  }

  if (status.kind === "loading") return <Loading label="Cargando la tienda…" />
  if (status.kind === "error") {
    return (
      <FullScreen>
        <EmptyState icon={AlertTriangle} title="No pudimos cargar la tienda" description={status.message} action={<Button onClick={retry}>Reintentar</Button>} />
      </FullScreen>
    )
  }
  return <>{children}</>
}
