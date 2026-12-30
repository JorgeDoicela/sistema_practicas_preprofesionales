# Praxis Hub — Frontend (`web-emitesis`)

Aplicación web construida con **Next.js 16 (App Router)**, **React 19**, **TypeScript** y **Tailwind CSS v4**.

## Stack principal

- **Framework:** Next.js 16, React 19, TypeScript 5
- **Estilos y UI:** Tailwind CSS v4, Framer Motion, Lucide React, Recharts, Sonner
- **Comunicación:** Axios (`src/services/`), Socket.IO Client (`src/providers/SocketProvider.tsx`)
- **Mapas y PDF:** Leaflet, `@react-pdf-viewer/*`, `pdfjs-dist`
- **Seguridad y acceso:** WebAuthn (`@simplewebauthn/browser`), Google reCAPTCHA v3 (inyectado en runtime desde `.env`), i18n ES/EN (`src/i18n/`)

## Desarrollo local (sin Docker)

Requisitos: Node.js 22+ y API local corriendo en el puerto `5000`.

1. Configurar `NEXT_PUBLIC_API_URL` (ej. `http://127.0.0.1:5000/api`) y `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` en el archivo único `.env` de la **raíz del repositorio** (`next.config.ts` lo carga automáticamente en desarrollo local sin sobrescribir `process.env`).
2. Ejecutar desde la raíz del monorepo (`npm run dev`) o dentro de `web-emitesis/`:
   ```bash
   npm run dev
   ```
   Disponible en `http://localhost:3005`.

## Scripts

- `npm run dev` — servidor de desarrollo con Turbopack (puerto `3005`)
- `npm run build` — compilación de producción con validación TypeScript estricta
- `npm run start` — servidor de producción
- `npm run lint` — análisis con ESLint

## Estructura

- `src/app/` — rutas App Router (públicas y dashboards por rol)
- `src/components/` — componentes modulares por dominio (`auth`, `chat`, `dashboard`, `documents`, `navigation`, `profile`, `shared`, `tour`, `ui`)
- `src/providers/` — contextos globales (`ThemeProvider`, `LanguageProvider`, `SocketProvider`, `ChatProvider`, `ReCaptchaProviderWrapper`, `ThemeScript`)
- `src/services/` — clientes HTTP tipados hacia la API NestJS
- `src/hooks/`, `src/lib/`, `src/constants/`, `src/types/`, `src/utils/`, `src/i18n/`

## Documentación técnica

Consulta la especificación completa de rutas, servicios y componentes en [docs/05-frontend-web](../docs/05-frontend-web/01-arquitectura-nextjs-y-rutas.md) y el [Índice General](../docs/00-indice-general.md).
