# Diseño de la base de datos (Supabase / PostgreSQL)

Estado: **aplicado en el proyecto de pruebas `shopnow-staging`** (Supabase, región São Paulo, plan gratuito, ref `vnftjfhtlhldpamwublm`) el 2026-12-17. Producción aún no existe. La app todavía usa datos simulados: falta conectar el adaptador (Fase 2).

## 1. Diagnóstico del repositorio

- La aplicación (Next.js 16, React 19, TypeScript strict) está completa como prototipo: 13 módulos, 50 rutas, datos simulados en memoria (Zustand).
- La UI ya consume interfaces de servicio (`src/services/contracts.ts`) y las reglas de negocio viven en funciones puras (`src/services/mock`, `src/modules/*/domain`). Eso permite cambiar el adaptador mock por Supabase sin reescribir pantallas.
- No había backend, autenticación real, migraciones ni pruebas automatizadas.
- Las reglas del prototipo (stock por variante, reservas, snapshot de ventas, límites de descuento, transiciones de pedidos, cuadre de caja) se trasladaron a la base de datos para que se cumplan en el servidor y no solo en el navegador.

## 2. Arquitectura objetivo

```
Navegador ──► Next.js (Vercel)
               ├─ Server Components / Server Actions ──► Supabase (clave anon + sesión del usuario)
               │     • lecturas: tablas con RLS
               │     • escrituras críticas: funciones RPC (transacción única)
               ├─ Tienda virtual: cliente anónimo en el servidor (sin sesión)
               └─ Tareas administrativas (invitar usuarios): service_role SOLO en el servidor
Supabase
  ├─ PostgreSQL: tablas + RLS + funciones RPC + auditoría
  ├─ Auth: correo y contraseña (después: enlace mágico / Google)
  ├─ Storage: bucket product-images, carpeta por tienda
  └─ pg_cron: liberar reservas vencidas cada 5 minutos
```

Límites entre módulos: cada módulo de la UI habla con su servicio (`ProductService`, `SalesService`…). El adaptador Supabase implementa esas mismas interfaces llamando a las RPC de la tabla de la sección 5.

## 3. Modelo entidad-relación

```mermaid
erDiagram
  stores ||--|| store_settings : tiene
  stores ||--o{ store_members : equipo
  user_profiles ||--o{ store_members : pertenece
  stores ||--o{ subscriptions : plan
  subscription_plans ||--o{ subscriptions : ""
  stores ||--o{ categories : ""
  categories ||--o{ products : ""
  products ||--o{ product_variants : "talla x color"
  products ||--o{ product_images : ""
  product_variants ||--o{ inventory_movements : "libro del stock"
  product_variants ||--o{ stock_reservations : ""
  suppliers ||--o{ purchases : ""
  purchases ||--o{ purchase_items : ""
  purchases ||--o{ purchase_receipts : "recepciones"
  customers ||--o{ sales : ""
  customers ||--o{ orders : ""
  sales ||--o{ sale_items : "snapshot"
  sales ||--o{ payments : ""
  sales ||--o{ returns : ""
  returns ||--o{ return_items : ""
  orders ||--o{ order_items : ""
  orders ||--o{ order_status_history : ""
  orders ||--o{ stock_reservations : ""
  orders |o--o| sales : "al entregar"
  cash_registers ||--o{ cash_sessions : ""
  cash_sessions ||--o{ cash_movements : ""
  stores ||--o{ audit_logs : ""
```

36 tablas en 11 migraciones (`supabase/migrations/`):

| Migración | Contenido |
| --- | --- |
| 0100 fundaciones | planes, tiendas, configuración, perfiles, membresías, permisos por rol, suscripciones, auditoría, consecutivos |
| 0200 catálogo e inventario | categorías, productos, imágenes, variantes, movimientos, reservas |
| 0300 compras | proveedores, órdenes de compra, ítems, recepciones |
| 0400 clientes, ventas y caja | clientes, direcciones, cajas, sesiones, movimientos de caja, ventas, líneas, pagos, devoluciones |
| 0500 pedidos | pedidos, ítems, historial de estados |
| 0600 plataforma y reportes | superadmin, resumen de ventas, valor de inventario, disponibilidad pública |
| 0700 RLS y permisos | políticas y privilegios de todas las tablas y funciones |
| 0800 Storage | bucket de imágenes con rutas por tienda |
| 0900 planes | Básico, Crecimiento y Profesional (precios del prototipo) |
| 1000 ajustes | correcciones del asesor de Supabase: `search_path` fijo, una política por acción, índices completos en llaves foráneas |
| 1100 tarea programada | `pg_cron` libera reservas vencidas cada 5 minutos |

### Cómo está "bien relacionada"

- **Llaves foráneas compuestas por tienda.** Cada tabla comercial tiene `store_id` y `UNIQUE (store_id, id)`. Las hijas referencian `(store_id, padre_id)`. Ejemplo: una venta de la tienda A no puede apuntar a un cliente de la tienda B; la base de datos lo rechaza aunque el código tenga un error.
- **Sin borrados destructivos.** `ON DELETE RESTRICT` en todo lo comercial. Ventas, movimientos, pagos, devoluciones, caja, historial de pedidos y auditoría son de solo inserción (un disparador impide editarlos o borrarlos). Las ventas se anulan, no se borran.
- **Restricciones de integridad.** Stock nunca negativo (`CHECK`), signo del movimiento coherente con su tipo, `total = subtotal − descuento`, recibido ≤ pedido, una sola caja abierta por registro, un solo propietario por tienda, SKU y código de barras únicos por tienda.

### Cómo está optimizada

- **Índices diseñados por consulta**: listado de productos por estado, bandeja de pedidos por estado y fecha, historial de ventas por fecha (con `INCLUDE` de total y estado para no leer la tabla), escaneo por código de barras, alertas de stock bajo (índice parcial), reservas activas (índice parcial).
- **Toda llave foránea tiene índice** (verificado por la prueba `03_indices_y_rls.sql`), salvo las de "quién lo hizo" hacia `auth.users`, que solo se usan si se borra un usuario.
- **RLS barata**: las políticas calculan la lista de tiendas del usuario una sola vez por consulta y la usan como condición de índice. Medido con 200 tiendas y 400.000 variantes: la lista de productos de un vendedor pasó de 44,6 ms a 5,6 ms frente a la forma ingenua.
- **Operaciones en una sola llamada**: vender, recibir compras o confirmar pedidos es una RPC (una ida y vuelta, una transacción).
- **Stock denormalizado y consistente**: `product_variants.stock` se lee directo (rápido) y solo lo cambia el disparador de `inventory_movements`, bajo bloqueo de fila.
- **Concurrencia**: las RPC bloquean las variantes en orden de id (evita interbloqueos). Probado: dos ventas simultáneas de la última unidad → una se completa y la otra recibe "Sin existencias suficientes".

## 4. Matriz de acceso por rol y tienda

| Área | OWNER | ADMIN | SELLER | Superadmin | Anónimo (tienda virtual) |
| --- | --- | --- | --- | --- | --- |
| Catálogo | gestiona | gestiona | consulta | — | ve productos activos, sin costo ni stock exacto |
| Inventario (movimientos) | gestiona | gestiona | — | — | ve disponibilidad |
| Compras y proveedores | gestiona | gestiona | — | — | — |
| Ventas (POS) | vende | vende | vende | — | — |
| Descuento máximo | 30 % | 30 % | 10 % | — | — |
| Anular / devolver | sí | sí | no | — | — |
| Caja | abre, cierra cualquiera | abre, cierra cualquiera | abre y cierra la suya | — | — |
| Clientes | gestiona | gestiona | consulta y crea | — | — |
| Pedidos | gestiona y cancela | gestiona y cancela | avanza estados, no cancela | — | crea pedido, consulta con número + correo |
| Reportes y costos | sí | sí | — | — | — |
| Usuarios | todo menos a sí mismo | solo vendedores | — | ve equipos (sin datos comerciales) | — |
| Suscripción | sí | — | — | gestiona | ve planes |
| Auditoría | sí | sí | — | eventos de plataforma | — |
| Estado de la tienda | ve motivo | — | — | suspende / activa (con motivo) | — |

Los permisos viven en la tabla `role_permissions` (19 permisos), así que ajustar la matriz es cambiar filas, no código.

## 5. Políticas RLS y funciones

- RLS activado en **todas** las tablas (lo verifica una prueba). Se revocan los privilegios que Supabase concede por defecto y se conceden uno a uno.
- `authenticated`: lectura de filas de sus tiendas; escritura directa solo en datos simples (categorías, proveedores, clientes, configuración, campos no sensibles de productos y variantes).
- Escritura crítica solo por RPC `SECURITY DEFINER` que validan permiso, tienda y estado:

| RPC | Hace |
| --- | --- |
| `create_store` | crea tienda, configuración, OWNER, prueba de 14 días y caja principal |
| `update_store_member` | cambia rol/estado con reglas (nadie se toca a sí mismo, solo el OWNER gestiona ADMIN) |
| `save_product` | producto + variantes + movimiento de stock inicial, atómico |
| `register_inventory_movement` | entradas, salidas, ajustes, daños; las salidas no pueden tomar unidades reservadas |
| `create_purchase`, `set_purchase_status`, `receive_purchase` | compras y recepción parcial/completa con movimientos |
| `create_sale` | venta POS: límite de descuento por rol, bloqueo de variantes, snapshot, pago, movimiento, caja |
| `void_sale`, `create_return` | anulación y devoluciones (dañadas salen del inventario vendible) |
| `open_cash_session`, `add_cash_movement`, `close_cash_session` | caja con cuadre automático (esperado vs contado) |
| `place_order` (anónimo) | pedido con precios del servidor, reservas con vencimiento, cliente por correo |
| `transition_order` | estados del pedido; confirmar deja la reserva firme; entregar crea la venta |
| `track_order` (anónimo) | seguimiento con número + correo |
| `platform_store_overview`, `platform_set_store_status` | superadmin: agregados y suspensión auditada |
| `report_sales_summary`, `report_inventory_value` | ingresos, utilidad bruta, ticket promedio, métodos de pago, top productos |

- Tienda suspendida: queda en solo lectura y desaparece del catálogo público.
- Storage: escribir en `product-images/<store_id>/…` exige `catalog.manage` en esa tienda; solo imágenes de hasta 5 MB.

## 6. Migraciones y ambientes

| Ambiente | Base de datos | App |
| --- | --- | --- |
| Local / CI | PostgreSQL desechable (`npm run db:test`) | `next dev` |
| Preview | proyecto Supabase `shopnow-staging` (creado, migraciones 0100–1100 aplicadas) | Preview de Vercel por rama |
| Producción | proyecto Supabase "shopnow-prod" | `main` en Vercel |

- Las migraciones se aplican en orden y nunca se editan una vez aplicadas en producción: los cambios van en una migración nueva.
- Primero se aplican en staging, se prueban y luego en producción, cada vez con aprobación explícita.
- Variables en Vercel por ambiente: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (públicas) y `SUPABASE_SERVICE_ROLE_KEY` (solo servidor, nunca `NEXT_PUBLIC_`).
- Región sugerida: São Paulo (`sa-east-1`), la más cercana a Colombia.
- Costos (verificado en supabase.com/pricing, dic-2026): el plan gratuito permite 2 proyectos, 500 MB, **se pausa tras 1 semana sin actividad y no tiene copias de seguridad**. Pro cuesta desde 25 USD/mes por organización con copias diarias de 7 días. Para el piloto basta el gratuito; para operar una tienda real hace falta Pro.

## 7. Plan de pruebas

Ya implementado (`npm run db:test`, sin conexión a Supabase):

- **Aislamiento**: la tienda B no ve ni modifica productos, movimientos, auditoría, equipo ni ventas de A; no puede vender ni mover inventario de A; no puede crear productos con categorías de A.
- **Anónimo**: ve catálogo sin costo, stock ni NIT; no ve clientes ni ventas; no ejecuta RPC privadas.
- **Inventario**: el stock no se puede editar directo; los movimientos y la auditoría no se pueden borrar.
- **Ventas**: sin sobreventa, límite de descuento del vendedor, snapshot de precio, anulación devuelve stock.
- **Pedidos**: reserva al crear, el POS no vende unidades reservadas, transiciones válidas, entrega crea venta, reservas vencidas se liberan.
- **Devoluciones, caja y compras**: devolución parcial y dañada, cuadre exacto, recepción parcial y completa.
- **Superadmin**: no lee datos comerciales, ve agregados, suspensión deja la tienda en solo lectura.
- **Concurrencia**: dos ventas simultáneas de la última unidad.
- **Estructura**: RLS en todas las tablas y llaves foráneas indexadas.

En Supabase (`shopnow-staging`): las mismas definiciones que en local (huella idéntica de funciones, columnas, políticas, índices y privilegios) y la prueba de humo `supabase/tests/remoto/prueba-humo.sql` pasó (aislamiento, stock, ventas, tienda virtual y superadmin; los datos de prueba se revierten).

Asesor de Supabase tras los ajustes:
- Seguridad: quedan solo avisos esperados. Las RPC son `SECURITY DEFINER` ejecutables por usuarios (y tres por anónimos: `place_order`, `track_order`, `storefront_availability`) porque así está diseñado: cada una valida permiso y tienda por dentro. `store_counters` tiene RLS sin políticas a propósito (nadie la lee directo).
- Rendimiento: el asesor marca las llaves compuestas `(store_id, x_id)` aunque `x_id` ya tiene índice propio (que es lo que usa PostgreSQL); y los índices "sin uso" son normales en una base vacía.

Pendiente para fases siguientes: pruebas unitarias (Vitest) del adaptador Supabase y e2e (Playwright) de POS y pedido en línea contra staging.

## 8. Plan de implementación por fases

1. **Aprobación de este diseño** y de las decisiones pendientes (sección 9).
2. **Fase 2 · Multiempresa y seguridad**: crear proyecto staging, aplicar migraciones, autenticación real (login, registro, recuperar contraseña), selección de tienda, invitaciones, adaptador Supabase de configuración y usuarios.
3. **Fase 3 · Productos e inventario**: adaptador de catálogo, carga de imágenes a Storage, movimientos.
4. **Fase 4 · Compras**. 5. **Fase 5 · Ventas y caja**. 6. **Fase 6 · Clientes, pedidos y tienda virtual**. 7. **Fase 7 · Reportes**. 8. **Fase 8 · Superadmin**.
9. **Fase 9 · Producción**: proyecto Pro, copias, monitoreo, `pg_cron`, dominio.

Cada fase reemplaza una parte del adaptador mock y se publica en Preview antes de producción.

## 9. Decisiones pendientes (no se inventaron)

| # | Decisión | Valor provisional en el diseño |
| --- | --- | --- |
| 1 | ¿Cualquier persona puede registrar su tienda o solo el superadmin las crea? | Registro abierto con 14 días de prueba |
| 2 | ¿Cuánto dura la reserva de un pedido sin confirmar? ¿Qué pasa al vencer? | 48 horas (configurable por tienda); al vencer se libera la reserva y el pedido sigue pendiente |
| 3 | ¿La venta de un pedido en línea se registra al confirmar, al pagar o al entregar? | Al entregar (como el prototipo) |
| 4 | ¿Los vendedores pueden ver el costo de los productos? | Técnicamente sí pueden leerlo; los reportes de costo están bloqueados. Si no deben verlo, se mueve el costo a una tabla aparte |
| 5 | ¿Una tienda puede tener más de un propietario? | Uno solo |
| 6 | ¿El POS exige caja abierta para vender? | No; si hay caja abierta la venta se registra en ella |
| 7 | ¿Qué hace una tienda suspendida? | Solo lectura y fuera del catálogo público |
| 8 | Precios y límites de los planes | Los del prototipo; los límites aún no se hacen cumplir |
| 9 | Ocultar correo/documento de clientes a vendedores | Se hará en el servidor de Next.js (RLS no oculta columnas por rol) |
| 10 | ¿Los compradores tendrán cuenta (rol CUSTOMER)? | Aún no: compran sin cuenta y consultan con número + correo. `customers.user_id` queda listo |
| 11 | Plan de Supabase y región | Gratuito para el piloto, São Paulo |

## 10. Limitaciones conocidas

- Las pruebas locales usan una simulación mínima de Supabase (roles y `auth.uid()`); Storage y `pg_cron` solo se configuran en Supabase real.
- `place_order` es público: antes de abrir la tienda virtual hace falta un captcha o límite de solicitudes para evitar pedidos falsos que bloqueen stock.
- Los límites por plan (usuarios, productos) aún no se hacen cumplir.
- Invitar usuarios requiere una acción de servidor con `service_role` (Fase 2).
- Pagos divididos (dos métodos en una venta) quedan para después: hoy un pago por venta.
