# ADR 0003 · Reglas críticas en PostgreSQL (RLS + RPC)

- Estado: propuesta (pendiente de aprobación del propietario)
- Fecha: 2026-12-17

## Contexto

El producto es multiempresa y debe garantizar aislamiento entre tiendas, stock sin sobreventa y trazabilidad. En el prototipo esas reglas viven en funciones TypeScript que se ejecutan en el navegador, lo que no es una barrera de seguridad.

## Decisión

- Aislamiento por `store_id` con llaves foráneas compuestas `(store_id, id)` y Row Level Security en todas las tablas.
- Las operaciones que mueven stock, dinero o estados (ventas, devoluciones, caja, pedidos, compras, inventario) se ejecutan como funciones RPC de PostgreSQL en una sola transacción, con bloqueo de filas.
- El stock vive en `product_variants.stock` y solo lo modifica un disparador al insertar en `inventory_movements`.
- Registros históricos de solo inserción; anulaciones por cambio de estado.
- Los privilegios por defecto de Supabase se revocan y cada tabla/función se concede explícitamente.

## Consecuencias

- La UI y Next.js no pueden saltarse una regla aunque tengan un error: la base la rechaza.
- Parte de la lógica queda en SQL; se cubre con pruebas (`npm run db:test`).
- Toda tabla o función nueva debe incluir sus `GRANT` y políticas en la misma migración.

Detalle completo: `docs/backend/diseno-base-de-datos.md`.
