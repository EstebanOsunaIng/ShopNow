"use client"

import { useMemo, useState } from "react"
import { PageHeader } from "@/components/shared/page-header"
import { Section } from "@/components/shared/section"
import { SearchInput } from "@/components/shared/search-input"
import { ALL, FilterSelect } from "@/components/shared/filter-select"
import { Button } from "@/components/ui/button"
import { useCollection } from "@/stores/demo-store"
import { matches } from "@/lib/search"
import { ACTIVITY_META, ActivityFeed } from "./activity-feed"
import type { ActivityKind } from "@/types/domain"

const PAGE = 15

export function ActivityView() {
  const activity = useCollection("activity")
  const users = useCollection("users")
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState(ALL)
  const [userId, setUserId] = useState(ALL)
  const [limit, setLimit] = useState(PAGE)

  const filtered = useMemo(
    () =>
      activity.filter(
        (e) => (kind === ALL || e.kind === kind) && (userId === ALL || e.userId === userId) && matches(query, e.title, e.detail),
      ),
    [activity, kind, userId, query],
  )

  return (
    <>
      <PageHeader title="Actividad" description="Registro de operaciones de la tienda: ventas, pedidos, inventario, compras y configuración." back={{ href: "/dashboard", label: "Resumen" }} />
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <SearchInput value={query} onChange={(v) => { setQuery(v); setLimit(PAGE) }} placeholder="Buscar en la actividad" />
        <FilterSelect label="Tipo" value={kind} onChange={(v) => { setKind(v); setLimit(PAGE) }} allLabel="Todos los tipos" options={(Object.keys(ACTIVITY_META) as ActivityKind[]).map((k) => ({ value: k, label: ACTIVITY_META[k].label }))} />
        <FilterSelect label="Usuario" value={userId} onChange={(v) => { setUserId(v); setLimit(PAGE) }} allLabel="Todos los usuarios" options={users.map((u) => ({ value: u.id, label: u.name }))} />
      </div>
      <Section flush>
        <ActivityFeed events={filtered.slice(0, limit)} />
        {filtered.length > limit ? (
          <div className="border-t p-3 text-center">
            <Button variant="outline" size="sm" onClick={() => setLimit((l) => l + PAGE)}>
              Cargar más ({filtered.length - limit} restantes)
            </Button>
          </div>
        ) : null}
      </Section>
    </>
  )
}
