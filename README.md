# Praxis Hub (ISTPET) — Sistema de Gestión de Prácticas Preprofesionales

**Praxis Hub** es una plataforma web fullstack diseñada para administrar y auditar el ciclo completo de prácticas preprofesionales del Instituto Superior Tecnológico "Mayor Pedro Traversari" (ISTPET). El sistema centraliza la gestión de convenios, asignación de prácticas, asistencia geolocalizada con validación Haversine, flujo documental en cascada con versionado, evaluaciones duales (académica y empresarial), certificación PDF con verificación QR, mensajería en tiempo real y cumplimiento de la Ley Orgánica de Protección de Datos Personales (LOPDP) de Ecuador.

El repositorio está estructurado como un monorepo npm workspaces compuesto por el backend NestJS (`api-emitesis`), el frontend Next.js (`web-emitesis`), la configuración de producción con Docker Compose + Nginx + Certbot y scripts operativos para VPS Debian.

---

## Requisitos Previos

- **Node.js:** `22.x`
- **PostgreSQL:** `15.x` (local para desarrollo o contenedor `postgres:15-alpine` en producción)
- **Git**
- **Docker y Docker Compose v2** (requeridos únicamente para despliegue en producción)

---

## Inicio Rápido (Desarrollo Local)

1. **Clonar el repositorio e instalar dependencias:**
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd sistema_practicas_preprofesionales
   npm install --legacy-peer-deps
   ```

2. **Configurar variables de entorno (única fuente de verdad en la raíz):**
   ```bash
   cp .env.example .env
   ```
   Ajuste en `.env` los valores para desarrollo local: `DATABASE_URL` y `DIRECT_URL` apuntando a `localhost:5432`, `PUBLIC_APP_URL`/`WEBAUTHN_ORIGIN` en `http://localhost:3005`, `WEBAUTHN_RP_ID=localhost`, `NEXT_PUBLIC_API_URL=http://127.0.0.1:5000/api`, `SKIP_RECAPTCHA=true`, y secretos locales en `JWT_SECRET` y `JWT_REFRESH_SECRET`. Tanto `api-emitesis` como `web-emitesis` leen este archivo automáticamente.

3. **Inicializar base de datos y arrancar los servicios:**
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
   - **Frontend (`web-emitesis`):** `http://localhost:3005`
   - **Backend API (`api-emitesis`):** `http://localhost:5000/api`
   - **Swagger (solo desarrollo):** `http://localhost:5000/api/docs`

---

## Comandos Principales

| Alcance | Comando | Descripción |
| :--- | :--- | :--- |
| **Raíz** | `npm run dev` | Inicia backend y frontend concurrentemente leyendo `.env` de la raíz. |
| **Raíz** | `npm run dev:back` | Inicia únicamente `api-emitesis` en modo watch (puerto `API_PORT`, defecto `5000`). |
| **Raíz** | `npm run dev:front` | Inicia únicamente `web-emitesis` con Turbopack (puerto `3005`). |
| **Raíz (Prisma)** | `npm run db:generate` / `db:migrate` / `db:seed` | Ejecuta Prisma CLI (`generate`, `migrate deploy`, `db seed`) cargando el `.env` raíz. |
| **Backend (`api-emitesis`)** | `npm run build` | Ejecuta `npx prisma generate && nest build`. |
| **Backend (`api-emitesis`)** | `npm run test` / `npm run test:cov` | Ejecuta pruebas unitarias Jest (con o sin cobertura). |
| **Backend (`api-emitesis`)** | `npm run test:e2e` | Ejecuta pruebas End-to-End con Supertest. |
| **Backend (`api-emitesis`)** | `npm run lint` / `npm run format` | Ejecuta ESLint y Prettier. |
| **Frontend (`web-emitesis`)** | `npm run build` | Compila la aplicación Next.js de producción. |
| **Frontend (`web-emitesis`)** | `npm run lint` | Ejecuta ESLint (`eslint-config-next`). |

---

## Estructura Macro del Repositorio

```text
sistema_practicas_preprofesionales/
├── .github/workflows/       # Pipelines de GitHub Actions (ci.yml, cd.yml)
├── api-emitesis/            # Backend NestJS 11, Prisma ORM (27 modelos), Socket.io, Puppeteer
├── web-emitesis/            # Frontend Next.js 16 (App Router), React 19, Tailwind CSS 4
├── docs/                    # Biblioteca técnica modular Docs-as-Code (00-indice-general.md)
├── scripts/ops/             # Scripts operativos VPS Debian (setup-vps.sh, manage-db.sh, backup-db.sh)
├── docker-compose.prod.yml  # Orquestación de producción (db, api, web, nginx, certbot)
├── nginx.conf               # Proxy inverso HTTPS/WSS y terminación TLS Let's Encrypt
├── .env.example             # Plantilla de variables de entorno para producción
└── package.json             # Configuración de workspaces y scripts de desarrollo
```

---

## Documentación Técnica Completa

Toda la especificación detallada del sistema se mantiene bajo el estándar Docs-as-Code en el catálogo maestro:

- **[Documentación Técnica Completa](docs/00-indice-general.md)**
  - **01-arquitectura:** Visión general, diagramas C4 y reglas de negocio verificadas.
  - **02-base-de-datos:** Modelo Entidad-Relación, diccionario de las 27 tablas, migraciones y seeding.
  - **03-backend-api:** Arquitectura NestJS, catálogo de los 27 controladores REST y 2 gateways WebSocket.
  - **04-seguridad-y-cumplimiento:** JWT/2FA/WebAuthn, RBAC, hardening y cumplimiento LOPDP/ARCO.
  - **05-frontend-web:** Arquitectura Next.js, mapa de 45 rutas, 21 servicios HTTP y manual operativo por rol.
  - **06-devops-operaciones-y-calidad:** Entorno local, pruebas, Docker/Nginx/CI-CD y operación en VPS.

---

## Seguridad de Secretos y Licencia

- **Gestión de secretos:** Nunca versione archivos `.env`, claves SSH ni volcados de base de datos en Git. En producción (`~/emitesis/.env`), restrinja permisos con `chmod 600`.
- **Licencia:** Distribuido bajo licencia **MIT** (véase [LICENSE](LICENSE)).
