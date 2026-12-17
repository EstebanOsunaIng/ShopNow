"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, LogOut, ShieldCheck, Store } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCollection, useCurrentUser, useDemoStore } from "@/stores/demo-store"
import { ROLE } from "@/config/labels"
import { toast } from "sonner"
import { isBackendEnabled, setActiveStoreId, supabase } from "@/lib/supabase/client"

export function UserMenu() {
  const user = useCurrentUser()
  const users = useCollection("users")
  const setCurrentUser = useDemoStore((s) => s.setCurrentUser)
  const router = useRouter()

  async function signOut() {
    await supabase().auth.signOut()
    setActiveStoreId(null)
    // The cache is cleared on the login page, once these screens are unmounted.
    router.replace("/login")
  }

  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-md p-1 pr-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" aria-label="Menú de usuario">
        <Avatar className="size-7">
          <AvatarFallback className="bg-accent text-xs font-medium text-accent-foreground">{user.initials}</AvatarFallback>
        </Avatar>
        <span className="hidden text-left leading-tight md:block">
          <span className="block text-sm font-medium">{user.name}</span>
          <span className="block text-xs text-muted-foreground">{ROLE[user.role].label}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {isBackendEnabled ? (
          <DropdownMenuLabel className="font-normal">
            <span className="block text-sm font-medium">{user.name}</span>
            <span className="block text-xs text-muted-foreground">{user.email}</span>
          </DropdownMenuLabel>
        ) : <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Ver la demo como…</DropdownMenuLabel>}
        {isBackendEnabled ? null : users.filter((u) => u.status === "active").map((u) => (
          <DropdownMenuItem
            key={u.id}
            onSelect={() => {
              setCurrentUser(u.id)
              toast.info(`Ahora ves la demo como ${u.name} (${ROLE[u.role].label}).`)
            }}
          >
            <span className="flex-1">
              {u.name}
              <span className="block text-xs text-muted-foreground">{ROLE[u.role].label}</span>
            </span>
            {u.id === user.id ? <Check className="size-4" /> : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/select-store"><Store /> Cambiar de tienda</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/superadmin"><ShieldCheck /> Panel de plataforma</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {isBackendEnabled ? (
          <DropdownMenuItem onSelect={() => void signOut()}><LogOut /> Cerrar sesión</DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <Link href="/login"><LogOut /> Cerrar sesión</Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
