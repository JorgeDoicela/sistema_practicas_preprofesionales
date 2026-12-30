# Índice General de Documentación Técnica — Praxis Hub (ISTPET)

Catálogo maestro de la biblioteca técnica Docs-as-Code del repositorio `sistema_practicas_preprofesionales` (`api-emitesis` y `web-emitesis`), correspondiente al sistema **Praxis Hub** del Instituto Superior Tecnológico "Mayor Pedro Traversari" (ISTPET).

[Volver al README del repositorio](../README.md)

---

## 01. Arquitectura y Dominio

| Documento | Contenido |
| :--- | :--- |
| [01-vision-general-y-contexto.md](01-arquitectura/01-vision-general-y-contexto.md) | Propósito operativo, problemática resuelta, matriz RBAC de los 5 roles y stack tecnológico verificado. |
| [02-arquitectura-sistema-y-c4.md](01-arquitectura/02-arquitectura-sistema-y-c4.md) | Diagramas C4 (Contexto, Contenedores, Componentes), topología Docker/Nginx, tubería NestJS y frontera Next.js. |
| [03-reglas-de-negocio-y-flujos.md](01-arquitectura/03-reglas-de-negocio-y-flujos.md) | Geofencing Haversine multi-sede, máquina de estados documental, evaluación dual ponderada, certificación PDF/QR y tareas CRON. |

---

## 02. Base de Datos y Persistencia

| Documento | Contenido |
| :--- | :--- |
| [01-modelo-entidad-relacion.md](02-base-de-datos/01-modelo-entidad-relacion.md) | Diagramas Entidad-Relación por dominio (27 modelos y 4 enumeraciones) y políticas `onDelete`. |
| [02-diccionario-de-datos.md](02-base-de-datos/02-diccionario-de-datos.md) | Especificación columna por columna de las 4 enumeraciones y las 27 tablas en PostgreSQL/Prisma. |
| [03-migraciones-y-seeding.md](02-base-de-datos/03-migraciones-y-seeding.md) | Configuración `binaryTargets`, historial de las 21 migraciones, `docker-entrypoint.sh` y Master Seed v14.0. |

---

## 03. Backend API y Tiempo Real (`api-emitesis`)

| Documento | Contenido |
| :--- | :--- |
| [01-arquitectura-nestjs-y-transversales.md](03-backend-api/01-arquitectura-nestjs-y-transversales.md) | Bootstrap (`main.ts`), contrato `TransformInterceptor`/`HttpExceptionFilter`, `SanitizationPipe`, `StorageService`, `CoreModule` y plantillas `.hbs`. |
| [02-api-identidad-y-seguridad.md](03-backend-api/02-api-identidad-y-seguridad.md) | Endpoints REST de `/api/auth`, `/api/auth/2fa`, `/api/webauthn`, `/api/users` y `/api/privacy`. |
| [03-api-gestion-academica.md](03-backend-api/03-api-gestion-academica.md) | Endpoints REST de `/api/careers`, `/api/agreements`, `/api/internships`, `/api/attendance`, `/api/absences` y `/api/monitoring`. |
| [04-api-documentos-y-evaluacion.md](03-backend-api/04-api-documentos-y-evaluacion.md) | Endpoints REST de `/api/document-templates`, `/api/documents`, `/api/evaluations`, `/api/certification`, `/api/export` y `/api/reports`. |
| [05-api-comunicacion-ia-y-sistema.md](03-backend-api/05-api-comunicacion-ia-y-sistema.md) | Endpoints REST de `/api/chat`, `/api/notifications`, `/api/announcements`, `/api/ai`, `/api/analytics`, `/api/settings`, `/api/system-logs`, `/api/health` y `/api/maintenance`. |
| [06-websockets-y-tiempo-real.md](03-backend-api/06-websockets-y-tiempo-real.md) | Gateways Socket.io `/chat` y `/notifications`, autenticación JWT en handshake, presencia y catálogo de eventos. |

---

## 04. Seguridad y Cumplimiento Normativo

| Documento | Contenido |
| :--- | :--- |
| [01-autenticacion-rbac-y-hardening.md](04-seguridad-y-cumplimiento/01-autenticacion-rbac-y-hardening.md) | JWT/Refresh, lockout dinámico, 2FA TOTP, `TwoFactorGuard`, WebAuthn, aislamiento RBAC, Helmet, Throttler y reCAPTCHA v3. |
| [02-privacidad-lopdp-y-auditoria.md](04-seguridad-y-cumplimiento/02-privacidad-lopdp-y-auditoria.md) | Consentimiento LOPDP (`LopdpLog`), derechos ARCO y portabilidad (`DataRequest`), anonimización de chat y auditoría (`SystemLog`, `EmailLog`). |

---

## 05. Frontend Web (`web-emitesis`)

| Documento | Contenido |
| :--- | :--- |
| [01-arquitectura-nextjs-y-rutas.md](05-frontend-web/01-arquitectura-nextjs-y-rutas.md) | Configuración Next.js 16, árbol de providers, middleware de sesión, reglas RBAC y mapa completo de las 45 rutas. |
| [02-servicios-estado-y-tiempo-real.md](05-frontend-web/02-servicios-estado-y-tiempo-real.md) | Cliente Axios, persistencia dual de sesión, catálogo de los 21 servicios HTTP, Socket.io cliente, `i18n` y hooks. |
| [03-componentes-ui-y-manual-operativo.md](05-frontend-web/03-componentes-ui-y-manual-operativo.md) | Organización de componentes UI y flujos operativos verificados para los 5 roles. |

---

## 06. DevOps, Operaciones y Calidad

| Documento | Contenido |
| :--- | :--- |
| [01-entorno-local-y-estandares.md](06-devops-operaciones-y-calidad/01-entorno-local-y-estandares.md) | Requisitos previos, catálogo completo de variables de entorno, scripts reales del monorepo y configuración local. |
| [02-pruebas-y-calidad.md](06-devops-operaciones-y-calidad/02-pruebas-y-calidad.md) | Inventario de suites Jest/Supertest, comandos de pruebas y controles ejecutados en CI (`ci.yml`). |
| [03-despliegue-docker-nginx-y-cicd.md](06-devops-operaciones-y-calidad/03-despliegue-docker-nginx-y-cicd.md) | Dockerfiles multi-etapa, `docker-compose.prod.yml`, `nginx.conf`, Certbot y pipeline selectivo GHCR/SSH (`cd.yml`). |
| [04-operacion-vps-y-mantenimiento.md](06-devops-operaciones-y-calidad/04-operacion-vps-y-mantenimiento.md) | Bootstrap `setup-vps.sh`, `manage-db.sh`, respaldos con rotación a 30 días (`backup-db.sh`), restauración y endpoints de salud/mantenimiento. |
