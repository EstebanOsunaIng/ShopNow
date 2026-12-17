import Link from "next/link"
import type { InventoryMovement } from "@/types/domain"

/** Links a movement to the operation that originated it (traceability). */
export function ReferenceLink({ reference }: { reference: NonNullable<InventoryMovement["reference"]> }) {
  const href =
    reference.kind === "sale"
      ? `/sales/${reference.id}`
      : reference.kind === "purchase"
        ? `/purchases/${reference.id}`
        : reference.kind === "order"
          ? `/orders/${reference.id}`
          : reference.kind === "return"
            ? "/sales/returns"
            : null
  return href ? (
    <Link href={href} className="text-highlight hover:underline">{reference.label}</Link>
  ) : (
    <span className="text-muted-foreground">{reference.label}</span>
  )
}
