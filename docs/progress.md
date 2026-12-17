# Progreso del proyecto

## Fase actual

**Fase 0 · Prototipo navegable (mockup).** Solo datos simulados en memoria.

- No hay backend, base de datos, autenticación real, pagos, envío de mensajes ni facturación electrónica.
- No se conecta ningún servicio de producción (Supabase, pasarelas, WhatsApp, DIAN, Vercel).
- Cualquier cambio de fase requiere autorización explícita del propietario del proyecto.

Siguiente fase prevista: **Fase 1 · Análisis y diseño del backend** (modelo de datos, RLS, contratos de servicios). No se crean migraciones sin aprobación.

## Estado por área (2026-12-17)

| Área | Estado | Rutas |
| --- | --- | --- |
| Autenticación simulada | Completa | `/login`, `/register`, `/forgot-password`, `/select-store` |
| Resumen | Completa | `/dashboard`, `/dashboard/activity` |
| Inventario | Completa | `/inventory`, `/inventory/entries`, `/inventory/exits`, `/inventory/movements`, `/inventory/adjustments` |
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

No hay pruebas automatizadas (unitarias o e2e) en el repositorio todavía.

## Limitaciones conocidas

- El estado vive en memoria (Zustand). Recargar la página o abrir una URL directamente reinicia los datos de demostración. La navegación interna conserva los cambios.
- Las métricas de tiendas distintas a Casa Olivo son valores fijos de ejemplo.
- Una ruta dinámica con un id inexistente responde 200 y muestra un estado "no encontrado" en el cliente, no un 404 real.
- Exportaciones, carga de imágenes, invitaciones por correo y WhatsApp son simulados.
- Solo se maneja COP y la zona horaria America/Bogota.

## Próximos pasos sugeridos

1. Revisar el prototipo con usuarios reales de tiendas y ajustar flujos.
2. Fase 1: modelo de datos definitivo, políticas RLS, contratos de servicios, estrategia de auditoría.
3. Agregar pruebas unitarias para las reglas de dominio (`src/modules/*/domain`) antes de conectar el backend.
