import type { DemoDatabase } from "@/services/demo-database"
import type { IntakePlan, IntakeResult } from "@/modules/inventory/domain/garment-intake"
import { INTAKE_REASON } from "@/modules/inventory/domain/garment-intake"
import { demoId } from "@/lib/demo-clock"
import { registerManualMovement, saveProduct, type MutationResult, type Patch } from "./commerce"

/**
 * Demo version of one garment intake: same steps as the Supabase adapter
 * (create or update the product, add units, attach the photo), in memory.
 * `photoUrl` is a local object URL created by the caller for the demo.
 */
export function intakeGarment(db: DemoDatabase, plan: IntakePlan, userId: string, photoUrl: string | null): MutationResult<IntakeResult> {
  let current = db
  const patch: Patch = {}
  const apply = (next: Patch) => {
    Object.assign(patch, next)
    current = { ...current, ...next }
  }
  let productId: string
  if (plan.kind === "create") {
    const { patch: p, result } = saveProduct(current, plan.product, null, userId)
    apply(p)
    productId = result.id
  } else {
    productId = plan.productId
    if (plan.product) apply(saveProduct(current, plan.product, productId, userId).patch)
    if (plan.entries.length > 0) {
      apply(registerManualMovement(current, { type: "entry", lines: plan.entries, reason: INTAKE_REASON, note: "", userId }).patch)
    }
  }
  if (photoUrl) {
    apply({
      products: current.products.map((p) =>
        p.id === productId ? { ...p, images: [{ id: demoId("img"), tone: p.images[0]?.tone ?? "#d8cfc4", label: p.name, url: photoUrl }, ...p.images.filter((i) => !i.url)] } : p,
      ),
    })
  }
  return { patch, result: { key: plan.key, name: plan.name, ok: true, units: plan.units, productId } }
}
