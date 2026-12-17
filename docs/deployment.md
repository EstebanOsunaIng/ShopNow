# Despliegue en Vercel

> No ejecutar despliegues de producción, cambiar dominios ni modificar variables reales sin autorización explícita del propietario del proyecto.

El proyecto es compatible con Vercel sin configuración adicional: Next.js se detecta automáticamente, no hay `vercel.json` y la fase 0 no requiere variables de entorno.

## Conectar el repositorio (cuando se autorice)

1. En Vercel: **Add New… → Project → Import Git Repository** y elegir `EstebanOsunaIng/ShopNow`.
2. Framework preset: **Next.js** (automático). Build command `next build`, output automático, Node.js 20 o superior.
3. Rama de producción: `main`. Cada pull request genera un despliegue de **Preview** con su propia URL.
4. No agregar dominios personalizados hasta tener autorización.

## Entornos

| Entorno de Vercel | Origen | Uso |
| --- | --- | --- |
| Development | `vercel env pull` / `.env.local` | Desarrollo local |
| Preview | Ramas y pull requests | Revisión del prototipo y de cambios |
| Production | Rama `main` | Solo cuando se autorice |

Configura las variables por entorno en **Project → Settings → Environment Variables**, marcando solo los entornos que correspondan. En la fase de backend se recomienda un proyecto de Supabase distinto para Preview y para Production.

## Variables

Ver `.env.example`. Reglas:

- Nunca subir `.env`, `.env.local`, tokens, claves privadas ni credenciales al repositorio (`.gitignore` ya ignora `.env*` excepto `.env.example`).
- Solo variables con prefijo `NEXT_PUBLIC_` llegan al navegador; jamás usar ese prefijo para claves privilegiadas como `SUPABASE_SERVICE_ROLE_KEY`.

## Verificación previa

```bash
npm ci
npm run lint
npm run typecheck
npm run build
```
