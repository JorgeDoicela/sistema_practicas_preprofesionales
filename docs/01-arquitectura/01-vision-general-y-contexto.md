# Visión General y Contexto del Sistema — Praxis Hub (ISTPET)

Este documento describe el propósito operativo, los problemas institucionales que atiende, los actores con control de acceso basado en roles (RBAC) y el stack tecnológico verificado del sistema **Praxis Hub (ISTPET)**, implementado en el monorepo `sistema_practicas_preprofesionales` mediante los paquetes `api-emitesis` (backend) y `web-emitesis` (frontend).

---

## 1. Propósito y Alcance Operativo

**Praxis Hub (ISTPET)** es una aplicación web fullstack orientada a la gestión, control y trazabilidad del ciclo completo de prácticas preprofesionales en el Instituto Superior Tecnológico "Mayor Pedro Traversari" (ISTPET). El sistema centraliza la operación administrativa, académica y empresarial en una única base de datos relacional PostgreSQL, sustituyendo procesos dispersos basados en hojas de cálculo, correo electrónico y documentación impresa.

El alcance funcional implementado en el repositorio cubre:

- **Gestión de usuarios, carreras y convenios institucionales:** Administración de cuentas con 5 roles diferenciados, catálogo de carreras y control de vigencia de convenios con empresas receptoras.
- **Asignación y ciclo de vida de prácticas:** Creación de asignaciones (`Internship`) vinculando estudiante, empresa, carrera y tutor académico, con registro histórico de cambios de estado (`InternshipStatusHistory`) y modalidades (`PRESENCIAL`, `HIBRIDA`, `VIRTUAL`).
- **Control de asistencia geolocalizado y ausencias:** Registro diario de entrada y salida (`check-in` / `check-out`) validado mediante distancia geodésica (fórmula de Haversine) contra múltiples sedes configurables, respaldo fotográfico y gestión de justificaciones de ausencias (`Absence`).
- **Flujo documental jerárquico con versionado:** Plantillas descargables (`DocumentTemplate`), entregas de estudiantes, almacenamiento histórico de versiones (`DocumentVersion`), comentarios, anotaciones de revisión y aprobación en cascada por Tutor Académico y Coordinador.
- **Evaluación dual y visitas de monitoreo:** Calificación ponderada a partir de rúbricas independientes (académica y empresarial) y registro de visitas de seguimiento (`MonitoringVisit`).
- **Certificación automatizada y verificación pública:** Validación de elegibilidad, generación de certificado PDF mediante Handlebars y Puppeteer, asignación de código de verificación único y consulta pública en `/verificar/[code]`.
- **Comunicación en tiempo real y soporte asistido por IA:** Salas de chat con permisos configurables y notificaciones in-app sobre Socket.io, anuncios institucionales y asistente contextual respaldado por la API de OpenAI.
- **Cumplimiento de privacidad (LOPDP) y auditoría:** Solicitudes de derechos ARCO (`DataRequest`), bitácoras de privacidad (`LopdpLog`), registro de eventos del sistema (`SystemLog`) y trazabilidad de correos salientes (`EmailLog`).

---

## 2. Problemática Operativa que Resuelve

El diseño del sistema responde a cuatro deficiencias estructurales observadas en la gestión manual de prácticas preprofesionales:

| Deficiencia Operativa | Causa en el Proceso Manual | Mecanismo Técnico Implementado en Praxis Hub |
| :--- | :--- | :--- |
| **Falta de verificación de asistencia** | Bitácoras en Excel o papel firmadas de forma diferida sin evidencia de presencia física. | Validación de coordenadas GPS con Haversine contra `allowedLocations` (radio configurable), límite de un registro diario y evidencia fotográfica (`checkInPhoto`, `checkOutPhoto`, `ActivityPhoto`). |
| **Opacidad y retrasos en revisión documental** | Intercambio de archivos por correo sin historial de versiones ni visibilidad del responsable actual. | Máquina de estados estricta (`DocumentStatus`), versionado automático (`DocumentVersion`), notificaciones in-app/email en cada transición y tarea CRON diaria que marca vencimientos como `INCUMPLIDO`. |
| **Evaluación empresarial desconectada** | Rúbricas impresas sin integración con la calificación académica ni control de completitud. | Portal dedicado para el rol `EMPRESA` (`/empresa/*`), modelo `Evaluation` con restricción única `(internshipId, type)` y cálculo ponderado configurable en `SystemSetting`. |
| **Riesgo de incumplimiento LOPDP y pérdida de trazabilidad** | Copias físicas o locales sin registro de acceso ni mecanismo formal para solicitudes de titulares de datos. | Módulo `privacy` con solicitudes ARCO (`DataRequest`), bitácora `LopdpLog`, protección JWT del directorio `/uploads/` y respaldo automatizado de PostgreSQL. |

---

## 3. Actores y Matriz de Responsabilidades (RBAC)

El sistema define 5 roles en la enumeración `Role` de [schema.prisma](../../api-emitesis/prisma/schema.prisma). Cada rol dispone de un prefijo de navegación dedicado en `web-emitesis` y restricciones de autorización aplicadas en los controladores y servicios de `api-emitesis`.

| Rol (`Role`) | Prefijo Web | Responsabilidades Principales |
| :--- | :--- | :--- |
| **`ADMIN`** | `/admin` | Administración global de usuarios, carreras, anuncios, permisos de chat, parámetros del sistema (`SystemSetting`), logs (`SystemLog`, `LopdpLog`), salud del servidor (`/admin/salud`) y mantenimiento. |
| **`COORDINADOR`** | `/coordinador` | Gestión de convenios corporativos, asignación de prácticas a estudiantes, administración de plantillas de documentos, revisión final de documentos (`APROBADO_DEFINITIVO` / `RECHAZADO_COORDINADOR`), emisión de certificados, revisión de ausencias, evaluaciones y reportes. |
| **`TUTOR`** | `/tutor-academico` | Seguimiento de estudiantes asignados, configuración de fechas de apertura y entrega de documentos, primera revisión documental (`APROBADO_TUTOR` / `RECHAZADO_TUTOR`), revisión de asistencias/ausencias, registro de visitas de monitoreo y evaluación académica (`ACADEMICA`). |
| **`EMPRESA`** | `/empresa` | Consulta de estudiantes asignados a su empresa (`companyId`), supervisión de asistencias registradas y emisión de la evaluación empresarial (`EMPRESARIAL`). |
| **`ESTUDIANTE`** | `/dashboard` | Registro de asistencia diaria con GPS y fotografías, gestión de ausencias, descarga de plantillas, carga de documentos y correcciones, consulta de evaluaciones, ejercicio de derechos ARCO (`/dashboard/perfil/privacidad`) y descarga del certificado final. |

> [!IMPORTANT]
> Los usuarios con rol `COORDINADOR` pueden tener un `careerId` asignado. Cuando dicho campo está presente, los servicios de backend (como `DocumentsService`) restringen sus operaciones exclusivamente a las prácticas pertenecientes a su carrera.

---

## 4. Stack Tecnológico Verificado

Las versiones listadas a continuación corresponden a los manifiestos `package.json` reales del repositorio ([raíz](../../package.json), [api-emitesis](../../api-emitesis/package.json), [web-emitesis](../../web-emitesis/package.json)) y a [docker-compose.prod.yml](../../docker-compose.prod.yml).

| Capa | Paquete / Servicio | Tecnologías y Versiones | Responsabilidad |
| :--- | :--- | :--- | :--- |
| **Frontend Web** | `web-emitesis` (`web-praxis-hub`) | Next.js `16.1.6` (App Router), React `19.2.3`, TypeScript `^5`, Tailwind CSS `^4`, shadcn `^3.8.5` | Interfaz por rol, middleware de sesión y cabeceras HTTP, renderizado SSR/CSR. |
| **Visualización y Cliente Web** | `web-emitesis` | Axios `^1.13.6`, Socket.io Client `^4.8.3`, Leaflet `^1.9.4`, Recharts `^3.8.1`, `@react-pdf-viewer/*` + `pdfjs-dist`, `@simplewebauthn/browser`, `react-google-recaptcha-v3` | Consumo REST, tiempo real, mapas de geofencing, gráficas analíticas, visor PDF, passkeys y protección anti-bot. |
| **Backend API y WS** | `api-emitesis` | NestJS `^11.0.1`, TypeScript `^5.7.3`, Express, Socket.io `^4.8.3`, Swagger (`@nestjs/swagger` `^8.1.1`) | Lógica de negocio, API REST bajo `/api`, gateways WebSocket, tareas programadas (`@nestjs/schedule`). |
| **Seguridad Backend** | `api-emitesis` | Passport JWT, `bcrypt` `^6.0.0`, `otplib` `^12.0.1` (2FA TOTP), `@simplewebauthn/server` `^13.3.0`, `helmet` `^8.1.0`, `@nestjs/throttler` `^6.5.0`, `class-validator` | Autenticación multifactor/passwordless, rate limiting global, sanitización y validación estricta de DTOs. |
| **Generación de Documentos e IA** | `api-emitesis` | Puppeteer `^24.38.0`, Handlebars `^4.7.8`, `qrcode` `^1.5.4`, ExcelJS `^4.4.0`, Nodemailer `^8.0.1`, OpenAI SDK `^6.34.0` | Generación de certificados PDF, exportación a Excel, correos SMTP y asistente contextual IA. |
| **Base de Datos y ORM** | `db` / `api-emitesis` | PostgreSQL `15-alpine`, Prisma ORM `^5.22.0` | Persistencia relacional (27 modelos, 4 enums), migraciones versionadas y seeding. |
| **Almacenamiento de Archivos** | `api-emitesis` | Sistema de archivos local montado en volumen Docker (`api_uploads_prod:/app/uploads`) servido bajo `/uploads/*` con middleware JWT | Persistencia de documentos PDF, convenios, plantillas, fotos de asistencia, ausencias y certificados. |
| **Proxy Inverso y TLS** | `nginx` / `certbot` | Nginx `1.25-alpine`, Certbot (`certbot/certbot:latest`) | Terminación TLS 1.2/1.3 (Let's Encrypt), enrutamiento HTTP/WS y cabeceras HSTS/seguridad. |

---

## 5. Navegación Relacionada

- [Arquitectura del Sistema y Diagramas C4](./02-arquitectura-sistema-y-c4.md)
- [Reglas de Negocio y Flujos de Control](./03-reglas-de-negocio-y-flujos.md)
- [Modelo Entidad-Relación](../02-base-de-datos/01-modelo-entidad-relacion.md)
