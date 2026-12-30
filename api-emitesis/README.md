# Praxis Hub — Backend API (`api-emitesis`)

API REST y WebSocket construida con **NestJS 11**, **TypeScript**, **Prisma ORM 5** y **PostgreSQL**.

## Stack principal

- **Framework:** NestJS 11, Express, Socket.IO
- **Base de datos:** PostgreSQL 15 + Prisma ORM 5
- **Seguridad:** JWT + Passport, WebAuthn (`@simplewebauthn/server`), 2FA TOTP (`otplib`), Helmet, Throttler
- **Documentos y reportes:** Puppeteer + Handlebars (certificados PDF), ExcelJS, almacenamiento local en volumen `uploads/`
- **Integraciones:** OpenAI (asistente IA), Nodemailer (SMTP), Google reCAPTCHA v3

## Desarrollo local (sin Docker)

Requisitos: Node.js 22+ y servicio PostgreSQL local activo.

1. Configurar el archivo único `.env` en la **raíz del repositorio** (tomando como plantilla `../.env.example`), definiendo `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `API_PORT`, `PUBLIC_APP_URL`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN` y `SKIP_RECAPTCHA=true`.
2. Aplicar migraciones y semilla desde la raíz del monorepo:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
3. Iniciar en modo desarrollo (`npm run dev` desde la raíz o `npm run start:dev` en `api-emitesis/`):
   - API: `http://localhost:5000/api`
   - Swagger: `http://localhost:5000/api/docs`

## Scripts

- `npm run start:dev` — servidor en modo watch
- `npm run build` — `prisma generate` + compilación a `dist/main.js`
- `npm run start:prod` — `node dist/main.js`
- `npm run test` / `npm run test:cov` — pruebas unitarias con Jest
- `npm run test:e2e` — pruebas e2e
- `npm run lint` — análisis con ESLint

## Documentación técnica

Consulta la arquitectura, endpoints REST y WebSockets en [docs/03-backend-api](../docs/03-backend-api/01-arquitectura-nestjs-y-transversales.md) y el [Índice General](../docs/00-indice-general.md).
