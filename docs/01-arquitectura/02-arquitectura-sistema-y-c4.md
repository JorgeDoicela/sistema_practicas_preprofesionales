# Arquitectura del Sistema y Diagramas C4

Este documento describe la arquitectura física y lógica de **Praxis Hub (ISTPET)**, detallando la topología de contenedores en producción, el enrutamiento de tráfico en Nginx, la estructura modular del backend (`api-emitesis`) y las fronteras de ejecución del frontend (`web-emitesis`).

---

## 1. Vista de Contexto (C4 — Nivel 1)

El sistema interactúa con 5 perfiles de usuarios autenticados, visitantes públicos (consulta institucional y verificación de certificados mediante código QR) y 3 servicios externos (servidor SMTP para correo electrónico, API de OpenAI para el asistente contextual y Google reCAPTCHA v3 para protección de formularios).

```mermaid
flowchart LR
    subgraph Actores["Usuarios del Sistema"]
        EST["Estudiante"]
        TUT["Tutor Academico"]
        EMP["Empresa"]
        COO["Coordinador"]
        ADM["Administrador"]
        PUB["Usuario Publico (Verificacion QR)"]
    end

    PH["Praxis Hub (ISTPET)\nSistema Web de Practicas Preprofesionales"]

    subgraph Externos["Servicios Externos"]
        SMTP["Servidor SMTP\n(Nodemailer)"]
        OAI["OpenAI API\n(Asistente Contextual)"]
        RECAP["Google reCAPTCHA v3\n(Validacion Anti-Bot)"]
        LE["Let's Encrypt\n(Certificados TLS)"]
    end

    EST & TUT & EMP & COO & ADM & PUB -->|HTTPS / WSS| PH
    PH -->|Envio de correos| SMTP
    PH -->|Consultas contextuales| OAI
    PH -->|Verificacion de token| RECAP
    PH -->|Desafio ACME| LE
```

---

## 2. Vista de Contenedores y Topología de Red (C4 — Nivel 2)

En producción, el despliegue se ejecuta sobre un VPS Debian en AWS (`~/emitesis`) orquestado mediante [docker-compose.prod.yml](../../docker-compose.prod.yml) dentro de la red puente aislada `emitesis-network-prod`. Ningún servicio interno (`api`, `web`, `db`) expone puertos directamente al host; todo el tráfico externo ingresa exclusivamente por los puertos `80` y `443` del contenedor `nginx`.

```mermaid
flowchart TD
    Cliente["Navegador Web / Movil"]

    subgraph VPS["Host VPS Debian — Red Docker: emitesis-network-prod"]
        NGX["nginx (nginx:1.25-alpine)\nemitesis-proxy-prod\nPuertos 80 / 443"]
        CERT["certbot (certbot/certbot)\nemitesis-certbot-prod\nRenovacion cada 12h"]
        WEB["web (Next.js 16)\nemitesis-web-prod\nPuerto interno 3005"]
        API["api (NestJS 11)\nemitesis-api-prod\nPuerto interno 5000"]
        DB[("db (PostgreSQL 15)\nemitesis-db-prod\nPuerto interno 5432")]
        VOL_DB[("Volumen:\npostgres_data_prod")]
        VOL_UP[("Volumen:\napi_uploads_prod (/app/uploads)")]
    end

    Cliente -->|"HTTPS 443 / WSS"| NGX
    NGX -->|"/"| WEB
    NGX -->|"/api/* (REST)"| API
    NGX -->|"/uploads/* (JWT)"| API
    NGX -->|"/socket.io/* (WS)"| API
    CERT -.->|"Volumen compartido\n/etc/letsencrypt y /var/www/certbot"| NGX
    WEB -.->|"Dependencia healthy"| API
    API -->|"Prisma ORM"| DB
    API -->|"Lectura / Escritura"| VOL_UP
    DB --- VOL_DB
```

### 2.1 Tabla de Enrutamiento en Nginx

Configuración verificada en [nginx.conf](../../nginx.conf) para el dominio `praxis-hub.net` (`www.praxis-hub.net`):

| Ruta en Nginx | Destino Interno | Protocolo / Características | Propósito |
| :--- | :--- | :--- | :--- |
| `/.well-known/acme-challenge/` (HTTP 80) | `/var/www/certbot` | HTTP estático | Validación ACME de Let's Encrypt para emisión y renovación de certificados. |
| `/` (HTTP 80) | Redirección `301` | HTTPS | Fuerza tráfico cifrado TLS 1.2 / 1.3 en todas las solicitudes. |
| `/api/` (HTTPS 443) | `http://api:5000` | HTTP/1.1 + Upgrade | API REST global de NestJS (prefijo `api`, cuerpo máximo en Nginx `50M`). |
| `/uploads/` (HTTPS 443) | `http://api:5000` | HTTP/1.1 | Descarga de archivos subidos protegida por middleware JWT en NestJS. |
| `/socket.io/` (HTTPS 443) | `http://api:5000` | WebSocket (`Upgrade` / `upgrade`) | Conexiones en tiempo real para chat y notificaciones in-app. |
| `/` (HTTPS 443) | `http://web:3005` | HTTP/1.1 + Upgrade | Aplicación Next.js (`web-emitesis`). |

> [!NOTE]
> En desarrollo local (sin Nginx), el backend escucha en `http://localhost:5000` (Swagger disponible en `http://localhost:5000/api/docs`) y el frontend en `http://localhost:3005`. En producción (`NODE_ENV=production`), Swagger queda deshabilitado por condición explícita en [main.ts](../../api-emitesis/src/main.ts).

---

## 3. Vista de Componentes del Backend (`api-emitesis`) (C4 — Nivel 3)

El backend sigue una **arquitectura modular orientada a dominios** sobre NestJS 11. Todos los módulos se ensamblan en [app.module.ts](../../api-emitesis/src/app.module.ts) y atraviesan una tubería global de seguridad y transformación definida en [main.ts](../../api-emitesis/src/main.ts).

### 3.1 Tubería de Procesamiento de Solicitudes (Request Lifecycle)

```mermaid
flowchart LR
    REQ["Solicitud HTTP"] --> TP["Express trust proxy (1)\nHelmet + JSON/URL limit 10MB"]
    TP --> CORS["CORS Dinamico\n(CORS_ORIGINS)"]
    CORS --> TH["ThrottlerGuard Global\n(100 req / 60s)"]
    TH --> AUTH["Guards de Ruta\n(JwtAuthGuard / RolesGuard)"]
    AUTH --> PIPES["SanitizationPipe +\nValidationPipe (whitelist, forbidNonWhitelisted)"]
    PIPES --> CTRL["Controller -> Service -> PrismaService"]
    CTRL --> INT["TransformInterceptor\n(Respuesta estructurada)"]
    CTRL -.->|"Excepcion"| FLT["HttpExceptionFilter\n(Error normalizado)"]
```

### 3.2 Mapa de Módulos Registrados en `AppModule`

El backend registra **33 módulos en `AppModule.imports`** (29 módulos funcionales/infraestructura propios y 4 módulos base del framework: `ConfigModule`, `JwtModule`, `ScheduleModule`, `ThrottlerModule`), agrupados por responsabilidad técnica:

| Dominio | Módulos NestJS | Responsabilidad Principal |
| :--- | :--- | :--- |
| **Núcleo e Infraestructura** | `ConfigModule`, `JwtModule`, `ScheduleModule`, `ThrottlerModule`, `PrismaModule`, `CoreModule`, `StorageModule` | Configuración global, firma JWT (`expiresIn: '1h'`), planificador CRON, rate limiting, acceso PostgreSQL y almacenamiento en disco. |
| **Identidad y Seguridad** | `AuthModule`, `WebauthnModule`, `UsersModule`, `PrivacyModule` | Login, JWT, 2FA TOTP, Passkeys WebAuthn, gestión de usuarios y solicitudes ARCO / LOPDP. |
| **Gestión Académica** | `CareersModule`, `AgreementsModule`, `InternshipsModule`, `AttendanceModule`, `AbsencesModule`, `MonitoringModule` | Carreras, convenios, asignaciones de prácticas, asistencias GPS, ausencias y visitas de seguimiento. |
| **Documentación y Evaluación** | `DocumentTemplatesModule`, `DocumentsModule`, `EvaluationsModule`, `CertificationModule`, `ExportModule`, `ReportsModule` | Plantillas descargables, flujo de aprobación documental, rúbricas duales, certificados PDF/QR y reportes Excel/PDF. |
| **Comunicación e Inteligencia** | `ChatModule`, `NotificationsModule`, `AnnouncementsModule`, `AiModule`, `AnalyticsModule` | Chat WS/REST, notificaciones in-app y SMTP, anuncios institucionales, asistente OpenAI y métricas analíticas. |
| **Operación y Automatización** | `SettingsModule`, `SystemLogsModule`, `HealthModule`, `MaintenanceModule`, `AutomationModule` | Parámetros dinámicos (`SystemSetting`), logs de auditoría, endpoint de salud (`/api/health`), respaldos/mantenimiento y tareas CRON. |

### 3.3 Protección del Almacenamiento Estático (`/uploads/`)

A diferencia de soluciones de almacenamiento público, [main.ts](../../api-emitesis/src/main.ts) implementa dos controles sobre el volumen local `/app/uploads`:

1. **Middleware JWT obligatorio:** Toda petición a `/uploads/*` debe portar un token JWT válido en la cabecera `Authorization: Bearer <token>` o en la cookie `token`. Si el token falta o es inválido, responde `401 Unauthorized`.
2. **Lista blanca de subdirectorios:** Solo se exponen 7 subcarpetas específicas mediante `express.static`: `documents`, `agreements`, `templates`, `photos`, `attendance`, `absences` y `certificates`. Cualquier otra carpeta (como respaldos internos) queda inaccesible vía HTTP.

---

## 4. Arquitectura del Frontend (`web-emitesis`)

El frontend está construido sobre **Next.js 16 (App Router)** con separación entre enrutamiento público, middleware de borde para control de sesión y portales segmentados por rol:

- **Frontera de Sesión (`src/middleware.ts`):** Intercepta todas las rutas excepto estáticos de Next.js. Lee las cookies `token` y `user`:
  - Si un usuario autenticado accede a `/` o `/login`, redirige automáticamente a la ruta inicial de su rol (`ROLE_REDIRECTS`).
  - Si un usuario no autenticado accede a una ruta fuera de `PUBLIC_PREFIXES`, redirige a `/login?callbackUrl=<pathname>`.
  - Inyecta cabeceras de seguridad en todas las respuestas: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: camera=(self), microphone=(), geolocation=(self)`.
- **Capa de Servicios (`src/services/`):** 21 módulos TypeScript desacoplados que encapsulan todas las llamadas HTTP contra `/api/*` mediante cliente Axios centralizado.
- **Estado y Tiempo Real (`src/providers/`, `src/hooks/`):** Contextos React para sesión, tema, internacionalización (`src/i18n/`) y suscripciones Socket.io para chat y notificaciones.

---

## 5. Decisiones Arquitectónicas Clave

| Decisión | Justificación Técnica | Trade-off Asumido |
| :--- | :--- | :--- |
| **Monolito modular en NestJS** | Los 29 módulos propios de dominio e infraestructura comparten integridad referencial estricta en una sola base PostgreSQL y requieren transacciones atómicas (ej. versionado de documentos). | Escalado vertical del proceso Node.js en lugar de escalado independiente por microservicio. |
| **Almacenamiento en volumen Docker con middleware JWT** | Elimina dependencia de almacenamiento en la nube de terceros y garantiza control de acceso autenticado a evidencias fotográficas y documentos LOPDP. | Requiere respaldo periódico del volumen `api_uploads_prod` junto con la base de datos en el VPS. |
| **Certificados PDF renderizados con Puppeteer + Handlebars** | Permite maquetación HTML/CSS precisa en formato A4 horizontal (`landscape: true`) con incrustación de códigos QR. | Consume memoria adicional durante la ejecución de Chromium headless y requiere `PUPPETEER_EXECUTABLE_PATH` en contenedor Alpine/Debian. |
| **Proxy inverso Nginx + Certbot en contenedores separados** | Aísla la terminación TLS y la renovación automática de certificados (ciclo de 12h + recarga Nginx cada 6h) de la lógica de aplicación. | Exige que los puertos `80` y `443` del host estén libres y que el DNS de `praxis-hub.net` apunte al VPS antes de emitir el primer certificado. |

---

## 6. Navegación Relacionada

- [Visión General y Contexto](./01-vision-general-y-contexto.md)
- [Reglas de Negocio y Flujos de Control](./03-reglas-de-negocio-y-flujos.md)
- [Arquitectura NestJS y Transversales](../03-backend-api/01-arquitectura-nestjs-y-transversales.md)
- [Despliegue con Docker, Nginx y CI/CD](../06-devops-operaciones-y-calidad/03-despliegue-docker-nginx-y-cicd.md)
