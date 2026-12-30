# Entorno Local, Variables de Entorno y Estándares de Desarrollo

Este documento detalla los requisitos de entorno, variables de configuración, scripts reales del monorepo y herramientas de análisis estático de **Praxis Hub (ISTPET)**.

---

## 1. Requisitos Previos

| Dependencia | Versión Verificada | Uso |
| :--- | :--- | :--- |
| **Node.js** | `22.x` (usada en CI y Dockerfiles `node:22-alpine`) | Ejecución de `api-emitesis`, `web-emitesis` y scripts npm workspaces. |
| **PostgreSQL** | `15.x` (`postgres:15-alpine` en producción y CI) | Base de datos relacional principal. |
| **Git** | Cualquier versión reciente | Control de versiones. |
| **Chromium / Puppeteer** | Opcional en local (empaquetado en `api-emitesis/Dockerfile` en producción) | Generación de certificados y reportes PDF (`PUPPETEER_EXECUTABLE_PATH`). |

---

## 2. Catálogo de Variables de Entorno

Plantilla única en [.env.example](../../.env.example). Tanto desarrollo local (`.env` en la raíz del repositorio) como producción (`~/emitesis/.env` con Docker Compose) utilizan un **único archivo `.env` como fuente de verdad**:
- `api-emitesis` resuelve `../.env` mediante `ConfigModule.forRoot` y lee `process.env.PORT ?? process.env.API_PORT ?? 5000`.
- `web-emitesis` carga `../.env` al inicio de `next.config.ts` usando `process.loadEnvFile` (sin sobrescribir `process.env` en Docker/CI) y expone únicamente las variables públicas `NEXT_PUBLIC_*`.
- Prisma CLI utiliza el wrapper [scripts/with-root-env.js](../../scripts/with-root-env.js) desde los scripts `db:*` del `package.json` raíz.

| Variable | Ámbito | Obligatoria | Valor por Defecto / Ejemplo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `POSTGRES_USER` | Compose / VPS | Sí (prod) | `postgres` | Usuario de PostgreSQL del contenedor `db`. |
| `POSTGRES_PASSWORD` | Compose / VPS | Sí (prod) | — | Contraseña de PostgreSQL (debe coincidir con `DATABASE_URL`). |
| `POSTGRES_DB` | Compose / VPS | Sí (prod) | `emitesis_db` | Nombre de la base de datos. |
| `DATABASE_URL` | Backend (`api-emitesis`) | Sí | `postgresql://postgres:...@db:5432/emitesis_db?schema=public` | Cadena de conexión principal de Prisma. |
| `DIRECT_URL` | Backend (`api-emitesis`) | Sí | Igual a `DATABASE_URL` | Conexión directa utilizada por `prisma migrate`. |
| `JWT_SECRET` | Backend (`api-emitesis`) | Sí | Generado con `openssl rand -hex 32` | Clave de firma de Access Tokens (`1h`) y `mfaToken` (`5m`). |
| `JWT_REFRESH_SECRET` | Backend (`api-emitesis`) | Sí | Generado con `openssl rand -hex 32` | Clave de firma de Refresh Tokens (`7d`). Exigida por `AuthService` al arranque. |
| `PORT` / `API_PORT` | Backend | No | `5000` | Puerto de escucha HTTP/WS de NestJS. |
| `WEB_PORT` | Frontend / Compose | No | `3005` | Puerto de escucha de Next.js. |
| `CORS_ORIGINS` | Backend | Sí (prod) | `https://praxis-hub.net,https://www.praxis-hub.net` | Lista de orígenes permitidos separada por comas (HTTP y Socket.io). |
| `PUBLIC_APP_URL` | Backend | No | `http://localhost:3005` / `https://praxis-hub.net` | Base pública para URLs generadas por `StorageService`. |
| `WEBAUTHN_RP_ID` | Backend | No | `localhost` / `praxis-hub.net` | Relying Party ID para Passkeys WebAuthn. |
| `WEBAUTHN_ORIGIN` | Backend | No | `http://localhost:3005` / `https://praxis-hub.net` | Origen esperado para verificación WebAuthn. |
| `MAIL_USER` / `MAIL_PASS` | Backend | No | — | Credenciales SMTP para `EmailService` (Nodemailer). |
| `RECAPTCHA_SECRET_KEY` | Backend | No | — | Clave secreta de Google reCAPTCHA v3. |
| `SKIP_RECAPTCHA` | Backend | No | `true` (en local) | Desactiva validación remota de reCAPTCHA cuando vale `true`. |
| `OPENAI_API_KEY` | Backend | No | — | Clave API para el módulo `AiModule`. Si se omite, `/api/ai/status` reporta `available: false`. |
| `SKIP_PRISMA_SEED` | Backend (Docker) | No | `true` en producción | Controla si `docker-entrypoint.sh` ejecuta `prisma db seed` al arrancar. |
| `PUPPETEER_EXECUTABLE_PATH` | Backend | No | `/usr/bin/chromium-browser` (Docker) | Ruta al ejecutable Chromium para Puppeteer. |
| `NEXT_PUBLIC_API_URL` | Frontend (`web-emitesis`) | No | `http://127.0.0.1:5000/api` (dev) / `/api` (prod) | URL base consumida por Axios y Socket.io cliente. |
| `INTERNAL_API_URL` | Frontend (SSR/Rewrites) | No | `http://api:5000` (prod) / `http://127.0.0.1:5000` (dev) | Destino interno del rewrite `/uploads/:path*` en `next.config.ts`. |
| `DOMAIN` | `.env.example` | No | `praxis-hub.net` | Dominio institucional de referencia en `.env.example` (no interpolado automáticamente en `docker-compose.prod.yml` ni `nginx.conf`). |
| `GITHUB_REPOSITORY` | Compose / CD | Sí (prod) | `owner/repo` (minúsculas) | Inyectada por `cd.yml` en `~/emitesis/.env` para resolver imágenes `ghcr.io/<repo>-{api,web}:latest`. |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Frontend | No | — | Clave pública de sitio para Google reCAPTCHA v3. |
| `NEXT_PUBLIC_DATA_PROTECTION_EMAIL` | Frontend | No | — | Correo del delegado de protección de datos mostrado en vistas LOPDP (`web-emitesis/src/lib/privacy.ts`). |

> [!IMPORTANT]
> **Verificación de `JWT_REFRESH_SECRET`:** El constructor de [auth.service.ts](../../api-emitesis/src/auth/auth.service.ts) valida la existencia tanto de `JWT_SECRET` como de `JWT_REFRESH_SECRET` y detiene el arranque si falta cualquiera de las dos. Ambas variables están declaradas en `.env.example`, inyectadas en `docker-compose.prod.yml` y verificadas en el paso *fail-fast* de `cd.yml`.

---

## 3. Scripts Reales del Monorepo

### 3.1 Raíz (`package.json` — Workspaces `api-emitesis`, `web-emitesis`)

| Comando | Acción |
| :--- | :--- |
| `npm run dev` | Ejecuta concurrentemente `dev:back`, `dev:front` e `info` mediante `concurrently` (nota: el script `info` invoca `powershell -Command`, por lo que depende de Windows; en Linux/macOS ejecute `dev:back` y `dev:front` por separado). |
| `npm run dev:back` | Inicia `api-emitesis` en modo watch (puerto `API_PORT`, defecto `5000`). |
| `npm run dev:front` | Inicia `web-emitesis` con Turbopack en puerto `3005` (`http://localhost:3005`). |
| `npm run db:generate` | Ejecuta `npx prisma generate` en `api-emitesis` cargando `.env` raíz. |
| `npm run db:migrate` / `db:migrate:dev` | Ejecuta `prisma migrate deploy` / `migrate dev` cargando `.env` raíz. |
| `npm run db:seed` / `db:studio` | Ejecuta `prisma db seed` / `prisma studio` cargando `.env` raíz. |

### 3.2 Backend (`api-emitesis/package.json`)

| Comando | Acción |
| :--- | :--- |
| `npm run start:dev` | Servidor NestJS con recarga automática (`nest start --watch`). |
| `npm run build` | Ejecuta `npx prisma generate && nest build`. |
| `npm run start:prod` | Ejecuta el artefacto compilado `node dist/main.js`. |
| `npm run lint` | Ejecuta ESLint con corrección automática (`eslint "{src,apps,libs,test}/**/*.ts" --fix`). |
| `npm run format` | Formatea código con Prettier (`src/**/*.ts`, `test/**/*.ts`). |
| `npm run test` / `test:cov` / `test:e2e` | Ejecuta suites Jest unitarias, cobertura y pruebas E2E. |

### 3.3 Frontend (`web-emitesis/package.json`)

| Comando | Acción |
| :--- | :--- |
| `npm run dev` | Inicia Next.js con `--turbo -p 3005`. |
| `npm run build` | Compila la aplicación Next.js de producción. |
| `npm run start` | Sirve la compilación de producción. |
| `npm run lint` | Ejecuta `eslint` con configuración `eslint-config-next` (`16.1.6`). |

---

## 4. Secuencia de Configuración Local

1. Instalar dependencias (se recomienda `--legacy-peer-deps` al igual que en CI/Dockerfiles):
   ```bash
   npm install --legacy-peer-deps
   ```
2. Copiar [.env.example](../../.env.example) a `.env` en la raíz del repositorio y ajustar los valores locales (`localhost:5432`, `NEXT_PUBLIC_API_URL=http://127.0.0.1:5000/api`, `SKIP_RECAPTCHA=true`, `JWT_SECRET`, `JWT_REFRESH_SECRET`).
3. Generar cliente Prisma, aplicar migraciones y (opcionalmente) cargar datos de prueba desde la raíz:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
4. Iniciar ambos servicios desde la raíz:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3005`
   - Backend API: `http://localhost:5000/api`
   - Swagger (solo desarrollo): `http://localhost:5000/api/docs`

---

## 5. Navegación Relacionada

- [Pruebas y Aseguramiento de Calidad](./02-pruebas-y-calidad.md)
- [Despliegue con Docker, Nginx y CI/CD](./03-despliegue-docker-nginx-y-cicd.md)
- [Migraciones y Estrategia de Seeding](../02-base-de-datos/03-migraciones-y-seeding.md)
