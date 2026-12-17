import type { Customer, StoreUser, Supplier } from "@/types/domain"
import { daysAgo } from "@/lib/demo-clock"
import { DEMO_STORE_ID } from "./ids"

const storeId = DEMO_STORE_ID

export const users: StoreUser[] = [
  { id: "usr_owner", storeId, name: "Mariana Ríos", email: "mariana@casaolivo.example", role: "OWNER", status: "active", lastActiveAt: daysAgo(0, 18, 10), initials: "MR" },
  { id: "usr_admin", storeId, name: "Julián Pardo", email: "julian@casaolivo.example", role: "ADMIN", status: "active", lastActiveAt: daysAgo(0, 16, 40), initials: "JP" },
  { id: "usr_seller", storeId, name: "Camila Duarte", email: "camila@casaolivo.example", role: "SELLER", status: "active", lastActiveAt: daysAgo(0, 18, 25), initials: "CD" },
]

export const CURRENT_USER_ID = "usr_owner"

export const customers: Customer[] = [
  { id: "cus_01", storeId, name: "Valentina Restrepo", email: "valentina.r@correo.example", phone: "300 555 0101", city: "Medellín", document: "CC 1.000.555.101", createdAt: daysAgo(210), tags: ["Frecuente"], preferredSize: "S", notes: "Prefiere colores neutros. Avisar cuando llegue nueva colección de lino." },
  { id: "cus_02", storeId, name: "Daniela Ospina", email: "daniela.o@correo.example", phone: "301 555 0102", city: "Envigado", document: "CC 1.000.555.102", createdAt: daysAgo(180), tags: ["Frecuente", "Mayorista"], preferredSize: "M", notes: "Compra para su tienda en Envigado." },
  { id: "cus_03", storeId, name: "Sara Londoño", email: "sara.l@correo.example", phone: "302 555 0103", city: "Medellín", document: "CC 1.000.555.103", createdAt: daysAgo(160), tags: [], preferredSize: "M", notes: "" },
  { id: "cus_04", storeId, name: "Catalina Gómez", email: "catalina.g@correo.example", phone: "304 555 0104", city: "Sabaneta", document: "CC 1.000.555.104", createdAt: daysAgo(140), tags: ["Online"], preferredSize: "L", notes: "Siempre pide envío a domicilio." },
  { id: "cus_05", storeId, name: "Juliana Mejía", email: "juliana.m@correo.example", phone: "305 555 0105", city: "Medellín", document: "CC 1.000.555.105", createdAt: daysAgo(120), tags: ["Frecuente"], preferredSize: "XS", notes: "" },
  { id: "cus_06", storeId, name: "Natalia Herrera", email: "natalia.h@correo.example", phone: "310 555 0106", city: "Bello", document: "CC 1.000.555.106", createdAt: daysAgo(95), tags: [], preferredSize: "S", notes: "" },
  { id: "cus_07", storeId, name: "Isabella Cardona", email: "isabella.c@correo.example", phone: "311 555 0107", city: "Rionegro", document: "CC 1.000.555.107", createdAt: daysAgo(70), tags: ["Online"], preferredSize: "M", notes: "Prefiere pagar por transferencia." },
  { id: "cus_08", storeId, name: "Mariana Zapata", email: "mariana.z@correo.example", phone: "312 555 0108", city: "Medellín", document: "CC 1.000.555.108", createdAt: daysAgo(60), tags: [], preferredSize: "L", notes: "" },
  { id: "cus_09", storeId, name: "Laura Vélez", email: "laura.v@correo.example", phone: "313 555 0109", city: "Itagüí", document: "CC 1.000.555.109", createdAt: daysAgo(45), tags: ["Nueva"], preferredSize: "M", notes: "" },
  { id: "cus_10", storeId, name: "Ana María Toro", email: "anamaria.t@correo.example", phone: "314 555 0110", city: "Medellín", document: "CC 1.000.555.110", createdAt: daysAgo(30), tags: ["Online"], preferredSize: "S", notes: "" },
  { id: "cus_11", storeId, name: "Manuela Arango", email: "manuela.a@correo.example", phone: "315 555 0111", city: "Envigado", document: "CC 1.000.555.111", createdAt: daysAgo(18), tags: ["Nueva"], preferredSize: "M", notes: "" },
  { id: "cus_12", storeId, name: "Paula Correa", email: "paula.c@correo.example", phone: "316 555 0112", city: "La Ceja", document: "CC 1.000.555.112", createdAt: daysAgo(6), tags: ["Nueva", "Online"], preferredSize: "L", notes: "" },
]

export const suppliers: Supplier[] = [
  { id: "sup_01", storeId, name: "Textiles del Valle S.A.S.", contactName: "Hernán Quintero", email: "pedidos@textilesvalle.example", phone: "602 555 0301", city: "Cali", taxId: "900.555.301-1", categories: ["Blusas y camisas", "Vestidos"], leadTimeDays: 10, status: "active" },
  { id: "sup_02", storeId, name: "Denim Andino Ltda.", contactName: "Rosa Benítez", email: "ventas@denimandino.example", phone: "601 555 0302", city: "Bogotá", taxId: "900.555.302-2", categories: ["Pantalones y jeans", "Chaquetas y abrigos"], leadTimeDays: 15, status: "active" },
  { id: "sup_03", storeId, name: "Curtiembres La Estrella", contactName: "Óscar Villa", email: "comercial@curtiembres.example", phone: "604 555 0303", city: "La Estrella", taxId: "900.555.303-3", categories: ["Accesorios"], leadTimeDays: 7, status: "active" },
  { id: "sup_04", storeId, name: "Confecciones Aburrá", contactName: "Gloria Castaño", email: "gloria@confeccionesaburra.example", phone: "604 555 0304", city: "Itagüí", taxId: "900.555.304-4", categories: ["Vestidos", "Chaquetas y abrigos", "Blusas y camisas"], leadTimeDays: 12, status: "active" },
]
