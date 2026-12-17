"use client"

import { useState } from "react"
import { Loader2, MoreHorizontal, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { StatusBadge } from "@/components/shared/status-badge"
import { Field } from "@/components/shared/field"
import { useCollection } from "@/stores/demo-store"
import { useAction } from "@/hooks/use-action"
import { services } from "@/services"
import { ROLE } from "@/config/labels"
import { formatRelative } from "@/lib/format"
import { DEMO_NOW } from "@/lib/demo-clock"
import { SettingsNav } from "./settings-nav"
import type { RoleId } from "@/types/domain"

const STATUS = { active: { label: "Activo", tone: "success" }, invited: { label: "Invitación enviada", tone: "info" }, disabled: { label: "Desactivado", tone: "neutral" } } as const

function InviteDialog() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<RoleId>("SELLER")
  const [touched, setTouched] = useState(false)
  const { run, pending } = useAction()
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const nameOk = name.trim().length >= 3
  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setName(""); setEmail(""); setTouched(false) } }}>
      <DialogTrigger asChild><Button><UserPlus /> Invitar usuario</Button></DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Invitar usuario</DialogTitle><DialogDescription>Recibirá un correo para crear su contraseña (simulado).</DialogDescription></DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setTouched(true)
            if (!emailOk || !nameOk) return
            const ok = await run(() => services.settings.inviteUser({ name: name.trim(), email, role }), "Invitación registrada (simulado)")
            if (ok) setOpen(false)
          }}
          noValidate
        >
          <Field label="Nombre" htmlFor="inv-name" required error={touched && !nameOk ? "Ingresa el nombre." : undefined}><Input id="inv-name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={touched && !nameOk ? true : undefined} /></Field>
          <Field label="Correo" htmlFor="inv-email" required error={touched && !emailOk ? "Correo no válido." : undefined}><Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={touched && !emailOk ? true : undefined} /></Field>
          <Field label="Rol" htmlFor="inv-role" hint={ROLE[role].description}>
            <Select value={role} onValueChange={(v) => setRole(v as RoleId)}>
              <SelectTrigger id="inv-role" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{(["ADMIN", "SELLER"] as RoleId[]).map((r) => <SelectItem key={r} value={r}>{ROLE[r].label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null}Enviar invitación</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function UsersSettings() {
  const users = useCollection("users")
  const plans = useCollection("plans")
  const stores = useCollection("stores")
  const plan = plans.find((p) => p.id === stores[0].planId)
  const { run } = useAction()

  return (
    <>
      <PageHeader title="Configuración" description="Usuarios de la tienda y sus roles." actions={<InviteDialog />} />
      <SettingsNav />
      <Section title="Usuarios" description={`${users.filter((u) => u.status !== "disabled").length} de ${plan?.limits.users} usuarios incluidos en el plan ${plan?.name}`} flush>
        <Table>
          <TableHeader><TableRow><TableHead>Usuario</TableHead><TableHead>Rol</TableHead><TableHead className="hidden md:table-cell">Estado</TableHead><TableHead className="hidden md:table-cell">Última actividad</TableHead><TableHead className="w-10"><span className="sr-only">Acciones</span></TableHead></TableRow></TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="size-8"><AvatarFallback className="bg-accent text-xs text-accent-foreground">{u.initials}</AvatarFallback></Avatar>
                    <div><p className="font-medium">{u.name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div>
                  </div>
                </TableCell>
                <TableCell>{ROLE[u.role].label}</TableCell>
                <TableCell className="hidden md:table-cell"><StatusBadge tone={STATUS[u.status].tone}>{STATUS[u.status].label}</StatusBadge></TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{u.status === "invited" ? "—" : formatRelative(u.lastActiveAt, DEMO_NOW)}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Acciones para ${u.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Cambiar rol</DropdownMenuLabel>
                      {(["OWNER", "ADMIN", "SELLER"] as RoleId[]).map((r) => (
                        <DropdownMenuItem key={r} disabled={u.role === r} onSelect={() => run(() => services.settings.updateUser(u.id, { role: r }), `${u.name} ahora es ${ROLE[r].label.toLowerCase()}`)}>{ROLE[r].label}</DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      {u.status === "disabled" ? (
                        <DropdownMenuItem onSelect={() => run(() => services.settings.updateUser(u.id, { status: "active" }), "Usuario reactivado")}>Reactivar</DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem variant="destructive" onSelect={() => run(() => services.settings.updateUser(u.id, { status: "disabled" }), "Usuario desactivado")}>Desactivar acceso</DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
      <p className="mt-3 text-xs text-muted-foreground">Los cambios de permisos quedarán registrados en la auditoría cuando exista el backend. Un usuario puede pertenecer a varias tiendas con roles distintos.</p>
    </>
  )
}
