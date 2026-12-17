# Modelo de datos (prototipo)

> El esquema de base de datos propuesto para Supabase está en `supabase/migrations/` y se explica en `docs/backend/diseno-base-de-datos.md`.

Los tipos están en `src/types/domain.ts`. Todas las entidades comerciales tienen `storeId` (tenant). En la fase de backend cada colección será una tabla con `store_id` y políticas RLS.

## Plataforma

- **Store**: tienda (tenant). Incluye `metrics`, que son agregados visibles para superadmin.
- **Plan**: precio mensual y límites (usuarios, productos, almacenamiento).
- **Subscription**: plan, estado (`active`, `trialing`, `past_due`, `canceled`), periodo e historial de facturación.
- **PlatformAuditEvent**: acciones del superadmin sobre una tienda (suspender, activar, acceso de soporte) con motivo y actor.

## Usuarios

- **StoreUser**: usuario de una tienda con rol `OWNER`, `ADMIN` o `SELLER`.

## Catálogo e inventario

- **Category**, **Product** (precio, costo, estado, SKU base).
- **Variant**: combinación talla y color, con SKU y código de barras propios. **El stock vive en la variante.**
- **InventoryMovement**: entrada, salida, ajuste, venta, devolución, daño o compra. Guarda cantidad con signo, saldo resultante (`balanceAfter`), motivo, usuario y referencia al documento de origen. Es la trazabilidad del inventario: el stock nunca cambia sin movimiento.

## Compras

- **Supplier**, **Purchase** con **PurchaseItem** y recepciones parciales. Recibir mercancía crea movimientos de tipo compra.

## Ventas

- **Sale** con **SaleItem**. Cada línea guarda una copia (snapshot) de nombre, variante, precio y costo al momento de la venta, para que los reportes no cambien si después se edita el producto.
- Descuento con porcentaje, valor y quién lo autorizó.
- **SaleReturn**: devolución parcial o total. Las unidades revendibles vuelven al stock; las dañadas generan además un movimiento de daño.
- Una venta anulada no se borra: cambia de estado, guarda el motivo y revierte el stock con movimientos.

## Caja

- **CashSession** (apertura, cierre, conteo, diferencia) con **CashMovement** (ventas en efectivo, gastos, retiros, reembolsos).

## Clientes y pedidos

- **Customer**: datos de contacto y preferencias.
- **Order**: pedido de la tienda virtual con historial de estados. **Un pedido pendiente no es una venta**: reserva unidades. Cuando se marca como entregado se crea la venta y se descuenta el stock.

## Actividad

- **ActivityEvent**: feed de actividad del panel.

## Reglas clave implementadas en el prototipo

- Stock nunca negativo (`applyMovements` falla si una variante quedaría en negativo).
- Disponible = stock − unidades reservadas por pedidos en línea abiertos (pendiente, confirmado, en preparación, listo o enviado). Al entregarse, la reserva se convierte en venta.
- Ingresos, utilidad bruta (ingresos − costo de lo vendido) y flujo de caja se calculan por separado.
- Límite de descuento por rol: vendedor hasta 10 %, máximo general 30 %.
