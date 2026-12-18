# Progreso del proyecto

## Fase actual

**Fase 0 · Prototipo navegable (mockup).** Solo datos simulados en memoria.

- No hay backend, base de datos, autenticación real, pagos, envío de mensajes ni facturación electrónica.
- No se conecta ningún servicio de producción (Supabase, pasarelas, WhatsApp, DIAN, Vercel).
- Cualquier cambio de fase requiere autorización explícita del propietario del proyecto.

En curso: **Fase 2 · App conectada a Supabase (staging)**. Si las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` están definidas, la app usa la base real: inicio de sesión, registro, recuperación de contraseña, elección/creación de tienda, todas las operaciones del panel (vía RPC con permisos y RLS), tienda virtual con disponibilidad real, pedidos y consulta de pedido por número + correo, y panel de plataforma para administradores. Sin esas variables sigue funcionando como demostración en memoria. Ver `src/services/supabase/`.

Fase 1 · Análisis y diseño del backend (terminada): El modelo de datos, las políticas RLS y las funciones están escritos en `supabase/migrations/` y probados en un PostgreSQL local (`npm run db:test`). Ya están aplicados en el proyecto de pruebas `shopnow-staging` de Supabase (2026-12-17); la app sigue usando datos simulados hasta conectar el adaptador. Diseño y decisiones pendientes: `docs/backend/diseno-base-de-datos.md`.

### Ingreso de prendas (2026-12-17)

`/inventory/intake` permite ingresar prendas de dos formas:

- **Una prenda:** foto, nombre y unidades por talla (precio y categoría opcionales).
- **Cargue masivo:** Excel (`.xlsx`) con una fila por prenda (`Imagen`, `Nombre prenda`, una columna por talla, `Precio` y `Categoría` opcionales; también acepta el formato `Talla` + `Cantidad`). Las fotos se seleccionan junto con el Excel y se relacionan por el nombre del archivo indicado en `Imagen` (o por el nombre de la prenda). Hay plantilla descargable y vista previa con errores antes de confirmar.

Reglas: si el nombre ya existe (sin importar mayúsculas ni tildes) se suman unidades a esa prenda y las tallas nuevas se agregan como variantes; las prendas nuevas reciben SKU automático y color "Único"; sin precio quedan inactivas. Las fotos se reducen a 1600 px en WebP en el navegador y se guardan en Supabase Storage (`product-images/<tienda>/<producto>/…`) con su fila en `product_images`. Cada prenda se guarda por separado: si una falla, las demás quedan guardadas y se informa cuál falló. No requirió migraciones.

### Inicio según rol (2026-12-18)

La raíz `/` ya no muestra la portada del prototipo con los tres accesos: redirige a `/login`. Tras iniciar sesión (o si ya hay sesión al abrir `/login`), cada persona llega a su área según su rol (`src/modules/auth/home-route.ts`):

- Administrador de plataforma → `/superadmin`.
- Propietaria o personal con una sola tienda activa → `/dashboard` de esa tienda; con varias tiendas → `/select-store`.
- Clientes: no inician sesión; entran solo por el enlace que comparte cada tienda (`/shop/[slug]`).

Las rutas siguen protegidas por `AdminGate` y `PlatformGate` (sin sesión → `/login?next=…`; sin rol de plataforma → acceso denegado) y, de fondo, por RLS en la base de datos.

## Estado por área (2026-12-17)

| Área | Estado | Rutas |
| --- | --- | --- |
| Autenticación simulada | Completa | `/login`, `/register`, `/forgot-password`, `/select-store` |
| Resumen | Completa | `/dashboard`, `/dashboard/activity` |
| Inventario | Completa | `/inventory`, `/inventory/intake`, `/inventory/entries`, `/inventory/exits`, `/inventory/movements`, `/inventory/adjustments` |
| Productos | Completa | `/products`, `/products/new`, `/products/[id]`, `/products/[id]/edit` |
| Proveedores y compras | Completa | `/suppliers`, `/purchases`, `/purchases/[id]` |
| Ventas y POS | Completa | `/sales`, `/sales/pos`, `/sales/[id]`, `/sales/returns` |
| Caja | Completa | `/cash-register` |
| Clientes | Completa | `/customers`, `/customers/[id]`, `/customers/[id]/history` |
| Pedidos en línea | Completa | `/orders`, `/orders/[id]`, `/orders/tracking` |
| Reportes | Completa | `/reports`, `/reports/sales`, `/reports/inventory`, `/reports/products` |
| Configuración | Completa | `/settings`, `/settings/users`, `/settings/roles`, `/settings/preferences` |
| Tienda virtual | Completa | `/shop/[slug]`, `/shop/[slug]/catalog`, `/shop/[slug]/product/[id]`, `/shop/[slug]/cart`, `/shop/[slug]/account` |
| Superadmin | Completa | `/superadmin`, `/superadmin/stores`, `/superadmin/stores/[id]`, `/superadmin/subscriptions` |
| Tema claro/oscuro | Completa | Selector en todas las áreas, paleta "Arena y tinta" |

## Verificaciones ejecutadas

- `npm run lint`: 0 errores, 0 advertencias.
- `npm run typecheck` (`tsc --noEmit`): sin errores.
- `npm run build`: correcto, 203 páginas generadas.
- Las 50 rutas principales responden 200 con `next start`.
- Revisión en navegador (Playwright) a 1440 px y 390 px: sin errores de consola y sin desborde horizontal en móvil en las 47 rutas revisadas.
- Flujos probados de punta a punta en el navegador: venta en POS (descuenta stock, crea movimiento y movimiento de caja), pedido desde la tienda virtual (aparece como pendiente en `/orders`), suspensión de tienda desde superadmin (queda en el registro de auditoría).

- `npm run db:test`: aplica las migraciones en un PostgreSQL desechable y ejecuta las pruebas de aislamiento, permisos, inventario, ventas, pedidos, caja, compras, concurrencia e índices.

No hay pruebas unitarias ni e2e de la interfaz todavía.

## Limitaciones conocidas

Con Supabase (Fase 2):
- Invitar usuarios por correo aún no está disponible (necesita una función de servidor con la clave privada). La persona se registra y luego se le asigna el rol.
- Tras cada operación se recargan todos los datos de la tienda; suficiente para tiendas pequeñas, se optimizará con recargas parciales.
- Fotos de productos: se suben desde Ingreso de prendas o desde la galería del formulario de producto (agregar varias y quitar). Aún no se asocian a un color ni se pueden reordenar.
- El correo de confirmación de Supabase gratuito tiene un límite bajo de envíos por hora; para producción se necesita un SMTP propio.
- `place_order` es público: falta captcha/límite de intentos antes de producción.

Demostración (sin variables):
- El estado vive en memoria (Zustand). Recargar la página o abrir una URL directamente reinicia los datos de demostración. La navegación interna conserva los cambios.
- Las métricas de tiendas distintas a Casa Olivo son valores fijos de ejemplo.
- Una ruta dinámica con un id inexistente responde 200 y muestra un estado "no encontrado" en el cliente, no un 404 real.
- Exportaciones, carga de imágenes, invitaciones por correo y WhatsApp son simulados.
- Solo se maneja COP y la zona horaria America/Bogota.

## Próximos pasos sugeridos

1. Revisar el prototipo con usuarios reales de tiendas y ajustar flujos.
2. Fase 1: revisar y aprobar `docs/backend/diseno-base-de-datos.md` y sus decisiones pendientes; luego crear el proyecto staging en Supabase.
3. Agregar pruebas unitarias para las reglas de dominio (`src/modules/*/domain`) antes de conectar el backend.
