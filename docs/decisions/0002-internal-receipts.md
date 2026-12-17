# ADR 0002 · Comprobante interno, no factura electrónica

- Estado: aceptada
- Fecha: 2026-12-17

## Contexto

En Colombia la factura electrónica debe validarse con la DIAN (directamente o a través de un proveedor tecnológico autorizado). El prototipo no puede emitir documentos válidos.

## Decisión

El POS y el detalle de venta generan un **comprobante interno** que dice de forma visible "No es factura electrónica". No se usa la palabra "factura" para este documento en la interfaz.

## Consecuencias

- La integración con un proveedor de facturación electrónica es un trabajo futuro separado y requiere autorización.
- El modelo de venta guarda los datos necesarios (snapshots de líneas, impuestos a futuro, cliente) para poder emitir una factura más adelante.
