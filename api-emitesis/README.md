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

1. Crear `api-emitesis/.env`:
   ```env
   PORT=5000
   DATABASE_URL="postgresql://postgres:TU_PASSWORD@localhost:5432/emitesis_db?schema=public"
   DIRECT_URL="postgresql://postgres:TU_PASSWORD@localhost:5432/emitesis_db?schema=public"
   JWT_SECRET="tu_jwt_secret_largo_aleatorio"
   JWT_REFRESH_SECRET="tu_jwt_refresh_secret_largo_aleatorio"
   PUBLIC_APP_URL="http://localhost:3005"
   WEBAUTHN_RP_ID="localhost"
   WEBAUTHN_ORIGIN="http://localhost:3005"
   SKIP_RECAPTCHA="true"
   OPENAI_API_KEY=""
   MAIL_USER=""
   MAIL_PASS=""
   ```
2. Aplicar migraciones y semilla desde `api-emitesis/`:
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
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
