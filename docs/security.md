# Seguridad

## Estado en la fase de prototipo

- No hay autenticación real. El login, el registro y la recuperación de contraseña son simulados y no envían datos.
- No hay secretos en el repositorio ni en el cliente. `.env.example` solo lista nombres de variables futuras, sin valores.
- Toda la información es ficticia (nombres, NIT, direcciones, correos con dominio `.example`).
- El sitio declara `robots: noindex` para que el prototipo no se indexe.

## Lo que el prototipo ya representa en la UI

- **Roles**: OWNER, ADMIN y SELLER con permisos distintos (`src/modules/settings/domain/permissions.ts`). Un vendedor ve correos y documentos de clientes enmascarados y tiene un límite de descuento menor.
- **Acceso mínimo del superadmin**: el panel de plataforma solo muestra agregados por tienda (ventas de 30 días, pedidos, productos, usuarios). No muestra ventas individuales, clientes, costos ni márgenes.
- **Auditoría**: suspender o activar una tienda exige un motivo y queda en el registro de auditoría. Anular ventas, ajustar inventario y aplicar descuentos guarda quién lo hizo y por qué.
- **Sin borrado silencioso**: ventas anuladas, productos inactivos y tiendas suspendidas conservan sus datos.

## Requisitos para la fase de backend

Implementados en `supabase/migrations/` (pendientes de aplicar) y verificados con `npm run db:test`; ver `docs/backend/diseno-base-de-datos.md`.

El filtrado por `storeId` que hace hoy el frontend **no es una medida de seguridad**. Antes de conectar datos reales:

1. Aislar tenants en PostgreSQL con RLS en todas las tablas comerciales (`store_id = tenant del usuario autenticado`).
2. Validar en el servidor toda operación crítica: ventas, descuentos, ajustes de inventario, cambios de estado de pedidos y caja.
3. Descontar stock con transacciones atómicas en base de datos para evitar sobreventa.
4. Usar solo la clave pública (anon) en el cliente. La clave `service_role` nunca debe tener prefijo `NEXT_PUBLIC_` ni llegar al navegador.
5. Registrar en auditoría cualquier acceso de soporte del superadmin a datos de una tienda, con autorización de la tienda.
6. Tratar los datos personales de clientes conforme a la Ley 1581 de 2012 (Habeas Data) de Colombia.

## Facturación

El comprobante del POS es un **comprobante interno**, no una factura electrónica DIAN. Ver `docs/decisions/0002-internal-receipts.md`.
