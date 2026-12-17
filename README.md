# ShopNow

SaaS multi-tenant de gestión comercial para tiendas de ropa en Colombia: inventario por variante, punto de venta, caja, clientes, pedidos en línea, reportes, tienda virtual y panel de plataforma.

> **Fase actual: prototipo navegable con datos simulados.** No hay backend, pagos, autenticación real ni facturación electrónica. Ver [`docs/progress.md`](docs/progress.md).

## Cómo ejecutarlo

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev        # http://localhost:3000
```

Otros comandos:

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript sin emitir
npm run build      # build de producción
npm run start      # servir el build
```

No se necesitan variables de entorno en esta fase (ver `.env.example`).

## Recorrido sugerido

| Área | Entrada | Qué probar |
| --- | --- | --- |
| Panel de tienda | `/login` (credenciales de demo ya llenas; acepta cualquier correo y contraseña de 8+ caracteres) | Resumen, POS (`/sales/pos`, prueba el código `7709990001013`), inventario, pedidos, reportes |
| Tienda virtual | `/shop/casa-olivo` | Agregar al carrito y enviar un pedido; luego verlo en `/orders` navegando dentro de la app |
| Superadmin | `/superadmin` | Suspender o activar una tienda y ver el registro de auditoría |

En el menú de usuario del panel puedes cambiar entre los roles Propietario, Administrador y Vendedor para ver los permisos por rol.

## Qué está simulado

- Todos los datos (tiendas, productos, ventas, clientes) son ficticios y viven en memoria: **al recargar la página se reinician**.
- Login, registro, recuperación de contraseña e invitaciones de usuarios.
- Exportaciones de reportes, carga de imágenes y logo, mensajes de WhatsApp.
- Pagos: el POS registra el método de pago pero no cobra; la tienda virtual no procesa pagos.
- El comprobante del POS es interno y **no es una factura electrónica DIAN**.

## Estructura

```
src/app          Rutas (admin, auth, shop, superadmin)
src/modules      Módulos de negocio (components + domain)
src/components   UI compartida (shadcn/ui, layout, shared)
src/services     Contratos y adaptador mock
src/mocks        Datos simulados deterministas
src/stores       Estado de demostración (Zustand)
docs/            Documentación del proyecto
```

## Documentación

- [Progreso y fase actual](docs/progress.md)
- [Arquitectura](docs/architecture.md)
- [Modelo de datos](docs/data-model.md)
- [Módulos](docs/modules.md)
- [Seguridad](docs/security.md)
- [Sistema de diseño](docs/design-system.md)
- [Despliegue en Vercel](docs/deployment.md)
- [Decisiones (ADR)](docs/decisions/)

Las reglas para agentes de código están en [`AGENTS.md`](AGENTS.md) y [`CLAUDE.md`](CLAUDE.md).
