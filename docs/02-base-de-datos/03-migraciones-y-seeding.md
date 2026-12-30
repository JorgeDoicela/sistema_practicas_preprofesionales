# Migraciones y Estrategia de Seeding

Este documento detalla la configuración de Prisma ORM, el historial de migraciones versionadas, el ciclo de arranque del contenedor `api` en producción y la estructura del seeder institucional ([seed.ts](../../api-emitesis/prisma/seeds/seed.ts)).

---

## 1. Configuración de Prisma Client y Datasource

Definido en [schema.prisma](../../api-emitesis/prisma/schema.prisma):

- **Proveedor:** `postgresql` con soporte para `DATABASE_URL` (conexión operativa / pooler) y `DIRECT_URL` (conexión directa para migraciones).
- **Objetivos binarios (`binaryTargets`):** `["native", "linux-musl-openssl-3.0.x"]`. El segundo binario es obligatorio para que Prisma Client y el seeder funcionen dentro de la imagen Docker Alpine (`node:22-alpine` con OpenSSL 3).
- **Generación automática:** El script `postinstall` y el script `build` de [api-emitesis/package.json](../../api-emitesis/package.json) ejecutan `npx prisma generate`.

---

## 2. Historial de Migraciones Versionadas

El directorio [api-emitesis/prisma/migrations](../../api-emitesis/prisma/migrations) mantiene **21 migraciones cronológicas** que documentan la evolución del esquema:

| # | Identificador de Migración | Cambio Principal |
| :--- | :--- | :--- |
| 1 | `20260306045222_init_emitesis` | Esquema inicial base del sistema. |
| 2 | `20260315183856_add_role_empresa` | Incorporación del rol `EMPRESA`. |
| 3 | `20260315211206_add_login_lockout` | Campos `failedAttempts` y `lockoutUntil` en `User`. |
| 4 | `20260315212017_link_user_company` | Relación `User.companyId` -> `Company`. |
| 5 | `20260414130000_sync_password_reset_document_email_log` | Tokens de recuperación de contraseña, campos documentales y `EmailLog`. |
| 6 | `20260415000000_add_test_enabled_to_internship` | Bandera `testEnabled` para bypass controlado de geofencing. |
| 7 | `20260415140000_add_tutor_empresarial_role` | Rol intermedio de tutor empresarial (posteriormente unificado). |
| 8 | `20260415180000_add_system_log` | Tabla `SystemLog` de auditoría. |
| 9 | `20260415193000_document_review_annotations` | Campo JSON `reviewAnnotations` en `Document`. |
| 10 | `20260415200000_document_templates` | Catálogo `DocumentTemplate` y relación con `Document`. |
| 11 | `20260421150120_sync_schema_and_missing_tables` | Sincronización de tablas de seguimiento, ausencias, notificaciones y anuncios. |
| 12 | `20260421160000_add_modalidad_enum` | Enumeración `Modalidad` para carreras y prácticas. |
| 13 | `20260422162013_add_chat` | Tablas `ChatPermission`, `ChatRoom`, `ChatRoomMember` y `ChatMessage`. |
| 14 | `20260422165135_chat_lopdp_fields` | Campos `deletedAt` e `isAnonymized` en `ChatMessage`. |
| 15 | `20260422173238_add_monitoring_visit_fields` | Campos extendidos en `MonitoringVisit`. |
| 16 | `20260423154500_add_missing_fields_company_user_document` | Campos adicionales en `Company`, `User` y `Document`. |
| 17 | `20260502161119_remove_tutor_empresarial_role` | Eliminación del rol redundante tras consolidación. |
| 18 | `20260527102500_add_refresh_token` | Campo `User.refreshToken`. |
| 19 | `20260527105600_add_lopdp_log_table` | Tabla probatoria `LopdpLog`. |
| 20 | `20260611114000_unify_company_tutor_model` | Unificación del modelo de evaluación empresa/tutor (`evaluatorId`). |
| 21 | `20260611120000_career_name_modalidad_unique` | Restricción única compuesta `@@unique([name, modalidad])` en `Career`. |

---

## 3. Ciclo de Arranque y Aplicación de Migraciones en Producción

El contenedor `api` utiliza [docker-entrypoint.sh](../../api-emitesis/docker-entrypoint.sh) como punto de entrada antes de iniciar `node dist/main.js`:

```mermaid
flowchart TD
    START["Inicio contenedor emitesis-api-prod"] --> WAIT["Sondeo TCP a host:puerto de DATABASE_URL\n(por defecto db:5432, reintento cada 1.5s)"]
    WAIT --> MIG["npx prisma migrate deploy"]
    MIG --> CHK{"SKIP_PRISMA_SEED == 'true'?"}
    CHK -->|"Si (Produccion por defecto)"| APP["exec node dist/main.js"]
    CHK -->|"No"| SEED["npx prisma db seed"]
    SEED --> APP
```

> [!CAUTION]
> **Prohibido ejecutar `prisma db push` en producción.** El uso de `db push` altera el esquema sin registrar entradas en `_prisma_migrations`, provocando errores `P3005` en despliegues posteriores. En producción se utiliza exclusivamente `npx prisma migrate deploy` o el script operativo `scripts/ops/manage-db.sh` (`deploy-migrate` / `repair`).

---

## 4. Estrategia de Seeding Institucional (`seed.ts`)

El comando de seed configurado en [api-emitesis/package.json](../../api-emitesis/package.json) es `tsx prisma/seeds/seed.ts` (invocado mediante `npx prisma db seed`). El archivo [seed.ts](../../api-emitesis/prisma/seeds/seed.ts) implementa el **Master Seed v14.0** con datos modelados sobre la estructura académica del ISTPET "Mayor Pedro Traversari" (Quito, Ecuador).

### 4.1 Secuencia de Ejecución (12 Etapas)

> [!WARNING]
> **Operación destructiva:** La Etapa 1 de `seed.ts` purga todas las tablas de la base de datos antes de poblar el entorno. En producción `SKIP_PRISMA_SEED` permanece en `true` por defecto y el seeder solo debe ejecutarse explícitamente en entornos de prueba o reinicios autorizados (`./manage-db.sh reset --force`).

| Etapa | Acción en `seed.ts` | Cobertura de Modelos |
| :--- | :--- | :--- |
| **1/12** | Purga ordenada respetando llaves foráneas | Todas las tablas del esquema |
| **2/12** | Creación de carreras reales del ISTPET por modalidad | `Career` |
| **3/12** | Creación de plantillas documentales globales y específicas por carrera | `DocumentTemplate` |
| **4/12** | Creación de empresas receptoras de Quito y sus convenios | `Company`, `Agreement` |
| **5/12** | Creación de usuarios de los 5 roles (correos ASCII compatibles con validación HTML5 `type="email"`) y registro de aceptación LOPDP | `User`, `LopdpLog` |
| **6/12** | Registro de credenciales biométricas de prueba | `UserCredential` |
| **7/12** | Generación de prácticas con ciclo de vida completo (documentos en todos los estados, versiones, comentarios, asistencias, fotos de actividad, ausencias, visitas de monitoreo, evaluaciones e historial de estados) | `Internship`, `InternshipStatusHistory`, `Document`, `DocumentVersion`, `DocumentComment`, `Attendance`, `ActivityPhoto`, `Absence`, `MonitoringVisit`, `Evaluation` |
| **8/12** | Inserción masiva de ~1,500 registros de auditoría distribuidos en 7 categorías (`AUTH`, `HTTP`, `SYSTEM`, `PRIVACY`, `GPS`, `EMAIL`, `DOCUMENT`) | `SystemLog` |
| **9/12** | Generación de 120 registros de historial de correos | `EmailLog` |
| **10/12** | Creación de 7 anuncios globales (6 activos y 1 inactivo) y ~200 notificaciones in-app | `Announcement`, `InAppNotification` |
| **11/12** | Generación de solicitudes ARCO de cumplimiento LOPDP | `DataRequest` |
| **12/12** | Inicialización de matriz de permisos de chat (`ChatPermission`), 10 salas de conversación con mensajes y 13 parámetros globales en `SystemSetting` (incluyendo `chat_message_retention_days`) | `ChatPermission`, `ChatRoom`, `ChatRoomMember`, `ChatMessage`, `SystemSetting` |

### 4.2 Comandos Operativos de Base de Datos

| Entorno | Operación | Comando |
| :--- | :--- | :--- |
| **Desarrollo local** | Aplicar migraciones y crear nuevas | `cd api-emitesis && npx prisma migrate dev` |
| **Desarrollo local** | Regenerar Prisma Client | `cd api-emitesis && npx prisma generate` |
| **Desarrollo local** | Ejecutar seed destructivo de pruebas | `cd api-emitesis && npx prisma db seed` |
| **Producción VPS** | Aplicar migraciones seguras (con manejo P3005) | `./scripts/ops/manage-db.sh deploy-migrate` |
| **Producción VPS** | Respaldo manual antes de cambios | `./scripts/ops/manage-db.sh backup` |

---

## 5. Navegación Relacionada

- [Modelo Entidad-Relación](./01-modelo-entidad-relacion.md)
- [Diccionario de Datos](./02-diccionario-de-datos.md)
- [Operación en VPS y Mantenimiento](../06-devops-operaciones-y-calidad/04-operacion-vps-y-mantenimiento.md)
