import { isBackendEnabled } from "@/lib/supabase/config"
import type { Sale, Store } from "@/types/domain"
import { PAYMENT_METHOD } from "@/config/labels"
import { formatDateTime, formatMoney } from "@/lib/format"

/**
 * Internal receipt preview. It is NOT an electronic invoice (factura electrónica
 * DIAN); see docs/decisions/0002-internal-receipts.md.
 */
export function ReceiptPreview({ sale, store, customerName, sellerName }: { sale: Sale; store: Store; customerName?: string; sellerName?: string }) {
  return (
    <div className="mx-auto w-full max-w-[320px] rounded-md border bg-white p-4 font-mono text-[11px] leading-relaxed text-neutral-800 shadow-xs">
      <div className="text-center">
        <p className="text-sm font-semibold tracking-wide">{store.name.toUpperCase()}</p>
        <p>NIT {store.taxId}</p>
        <p>{store.address}</p>
        <p>Tel. {store.phone}</p>
        <p className="mt-2 border-y border-dashed border-neutral-300 py-1 font-semibold">COMPROBANTE INTERNO DE VENTA</p>
        <p className="text-[10px] text-neutral-500">No es factura electrónica de venta</p>
      </div>
      <div className="mt-2 space-y-0.5">
        <p className="flex justify-between"><span>N.º</span><span>{sale.number}</span></p>
        <p className="flex justify-between"><span>Fecha</span><span>{formatDateTime(sale.date)}</span></p>
        <p className="flex justify-between"><span>Cliente</span><span className="truncate pl-2">{customerName ?? "Consumidor final"}</span></p>
        {sellerName ? <p className="flex justify-between"><span>Atendió</span><span>{sellerName}</span></p> : null}
      </div>
      <div className="mt-2 border-t border-dashed border-neutral-300 pt-2">
        {sale.items.map((item) => (
          <div key={item.variantId} className="mb-1">
            <p className="truncate">{item.productName}</p>
            <p className="flex justify-between text-neutral-600">
              <span>{item.quantity} x {formatMoney(item.unitPrice)} · {item.variantLabel}</span>
              <span>{formatMoney(item.unitPrice * item.quantity)}</span>
            </p>
          </div>
        ))}
      </div>
      <div className="mt-2 space-y-0.5 border-t border-dashed border-neutral-300 pt-2">
        <p className="flex justify-between"><span>Subtotal</span><span>{formatMoney(sale.subtotal)}</span></p>
        {sale.discount > 0 ? <p className="flex justify-between"><span>Descuento</span><span>-{formatMoney(sale.discount)}</span></p> : null}
        <p className="flex justify-between text-sm font-semibold"><span>TOTAL</span><span>{formatMoney(sale.total)}</span></p>
        <p className="flex justify-between"><span>Pago</span><span>{PAYMENT_METHOD[sale.paymentMethod].label}</span></p>
      </div>
      <p className="mt-3 text-center text-[10px] text-neutral-500">Cambios dentro de los 30 días con este comprobante.{isBackendEnabled ? "" : " Vista previa de demostración."}</p>
    </div>
  )
}
