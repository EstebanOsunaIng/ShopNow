# Módulos

Cada módulo vive en `src/modules/<módulo>` con `components/` (UI) y, cuando tiene reglas propias, `domain/` (funciones puras).

| Módulo | Responsabilidad | Reglas de dominio |
| --- | --- | --- |
| `auth` | Login, registro, recuperación y selección de tienda (simulados) | — |
| `dashboard` | KPIs, gráficas, alertas de stock y actividad reciente | usa `reports/domain` |
| `products` | Catálogo, formulario con generador de variantes talla × color, detalle | `variants.ts`: orden de tallas, margen |
| `inventory` | Stock por variante, ingreso de prendas (una con foto o masivo por Excel), entradas, salidas, ajustes, historial de movimientos | `stock.ts`: niveles, reservas, disponible, aplicar movimientos sin negativos. `garment-intake.ts`: lectura del Excel, coincidencia por nombre, SKU automático y plan de cada prenda |
| `purchases` | Proveedores, órdenes de compra, recepción parcial | `purchases.ts`: progreso de recepción |
| `sales` | POS, ventas, anulación, devoluciones, comprobante interno | `totals.ts`: totales, utilidad bruta, límites de descuento |
| `cash-register` | Apertura, movimientos y cierre de caja con arqueo | `summary.ts`: esperado vs contado |
| `customers` | Clientes, ficha e historial de compras | `metrics.ts`: segmentos, enmascarado de datos |
| `orders` | Pedidos en línea, estados, tablero de seguimiento | transiciones en `config/labels.ts` |
| `reports` | Reportes de ventas, productos e inventario, exportación simulada | `analytics.ts`: periodos, KPIs, series, rankings |
| `settings` | Datos del negocio, usuarios, roles y preferencias | `permissions.ts`: matriz de permisos |
| `storefront` | Tienda virtual: inicio, catálogo, producto, carrito, cuenta | `catalog.ts`: filtros y disponibilidad pública |
| `superadmin` | Resumen de plataforma, tiendas, suscripciones, auditoría | `metrics.ts`: MRR, KPIs agregados |

## Servicios

`src/services/contracts.ts` define una interfaz por dominio (`products`, `inventory`, `sales`, `cash`, `orders`, `purchases`, `customers`, `settings`, `platform`). La UI solo usa `services`, nunca modifica el store directamente.
