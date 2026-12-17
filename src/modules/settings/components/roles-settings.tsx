"use client"

import { Check, Minus, X } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { DemoNotice } from "@/components/shared/demo-notice"
import { useCollection } from "@/stores/demo-store"
import { ROLE } from "@/config/labels"
import { PERMISSIONS, type Access } from "../domain/permissions"
import { SettingsNav } from "./settings-nav"
import type { RoleId } from "@/types/domain"

const ROLES: RoleId[] = ["OWNER", "ADMIN", "SELLER"]

function AccessCell({ access }: { access: Access }) {
  if (access === "full") return <span className="inline-flex items-center gap-1 text-success"><Check className="size-4" aria-hidden /><span className="text-xs">Total</span></span>
  if (access === "limited") return <span className="inline-flex items-center gap-1 text-warning"><Minus className="size-4" aria-hidden /><span className="text-xs">Limitado</span></span>
  return <span className="inline-flex items-center gap-1 text-muted-foreground"><X className="size-4" aria-hidden /><span className="text-xs">Sin acceso</span></span>
}

export function RolesSettings() {
  const users = useCollection("users")
  return (
    <>
      <PageHeader title="Configuración" description="Qué puede hacer cada rol dentro de la tienda." />
      <SettingsNav />
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {ROLES.map((r) => (
          <div key={r} className="rounded-lg border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="font-medium">{ROLE[r].label}</p>
              <span className="text-xs text-muted-foreground">{users.filter((u) => u.role === r).length} usuarios</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{ROLE[r].description}</p>
          </div>
        ))}
      </div>
      <Section title="Matriz de permisos" flush>
        <Table>
          <TableHeader><TableRow><TableHead>Módulo</TableHead>{ROLES.map((r) => <TableHead key={r}>{ROLE[r].label}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {PERMISSIONS.map((p) => (
              <TableRow key={p.module}>
                <TableCell className="whitespace-normal"><p className="font-medium">{p.module}</p><p className="text-xs text-muted-foreground">{p.description}{p.note ? ` · ${p.note}` : ""}</p></TableCell>
                {ROLES.map((r) => <TableCell key={r}><AccessCell access={p.access[r]} /></TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
      <DemoNotice className="mt-4">Representación visual. En el prototipo solo se aplican el límite de descuento y el enmascaramiento de datos de clientes para el rol Vendedor; la validación real se hará en el servidor con RLS.</DemoNotice>
    </>
  )
}
