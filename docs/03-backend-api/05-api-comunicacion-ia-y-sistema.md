# Especificación API — Comunicación, IA, Analíticas y Administración del Sistema

Catálogo verificado de endpoints REST para los módulos `chat`, `notifications`, `announcements`, `ai`, `analytics`, `settings`, `system-logs`, `health` y `maintenance` bajo el prefijo global `/api`.

---

## 1. Chat REST y Permisos entre Roles (`/api/chat`)

Controlador: [chat.controller.ts](../../api-emitesis/src/chat/chat.controller.ts). Todos los endpoints requieren `JwtAuthGuard`.

| Método | Ruta | Roles | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/chat/permissions` | `ADMIN` | — | Lista la matriz completa de permisos entre pares de roles (`ChatPermission`). |
| `PATCH` | `/api/chat/permissions` | `ADMIN` | Objeto `{ fromRole, toRole, isEnabled }` o arreglo bulk | Activa o desactiva la comunicación entre pares de roles. |
| `GET` | `/api/chat/rooms` | Cualquier usuario autenticado | — | Lista las salas de chat en las que participa el usuario. |
| `GET` | `/api/chat/rooms/:roomId/messages` | Cualquier usuario autenticado | Param: `roomId`, Query: `page=1`, `limit=50` | Historial paginado de mensajes de la sala (valida membresía). |
| `GET` | `/api/chat/unread` | Cualquier usuario autenticado | — | Retorna `{ count }` con el total de mensajes no leídos. |
| `GET` | `/api/chat/contacts` | Cualquier usuario autenticado | — | Lista usuarios con los que el rol actual tiene permiso habilitado para chatear. |
| `DELETE` | `/api/chat/messages/:id` | Cualquier usuario autenticado | Param: `id` | Borrado lógico de mensaje propio dentro de la ventana de 24 horas (Art. 22 LOPDP). |
| `GET` | `/api/chat/my-data` | Cualquier usuario autenticado | — | Exporta el historial de chat del usuario autenticado (Arts. 18 y 20 LOPDP). |

---

## 2. Notificaciones In-App (`/api/notifications`)

Controlador: [notifications.controller.ts](../../api-emitesis/src/notifications/notifications.controller.ts). Protegido por `JwtAuthGuard`.

| Método | Ruta | Parámetros | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications/my` | — | Lista las notificaciones recientes del usuario autenticado. |
| `GET` | `/api/notifications/unread-count` | — | Retorna `{ count }` con notificaciones no leídas. |
| `PATCH` | `/api/notifications/:id/read` | Param: `id` | Marca una notificación específica como leída. |
| `POST` | `/api/notifications/read-all` | — | Marca todas las notificaciones del usuario como leídas. |

---

## 3. Anuncios Institucionales (`/api/announcements`)

Controlador: [announcements.controller.ts](../../api-emitesis/src/announcements/announcements.controller.ts). Protegido por `JwtAuthGuard` y `RolesGuard`.

| Método | Ruta | Roles Permitidos | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/announcements` | `ADMIN` | `CreateAnnouncementDto` | Crea un anuncio global. |
| `GET` | `/api/announcements` | `ADMIN`, `COORDINADOR` | — | Lista todos los anuncios registrados (activos e inactivos). |
| `GET` | `/api/announcements/active` | Cualquier usuario autenticado | — | Retorna anuncios activos vigentes para mostrar en el dashboard. |
| `PATCH` | `/api/announcements/:id` | `ADMIN` | Param: `id`, Body: `UpdateAnnouncementDto` | Actualiza título, contenido, tipo, vigencia o estado de un anuncio. |
| `DELETE` | `/api/announcements/:id` | `ADMIN` | Param: `id` | Elimina un anuncio. |

---

## 4. Servicios de Inteligencia Artificial (`/api/ai`)

Controlador: [ai.controller.ts](../../api-emitesis/src/ai/ai.controller.ts). Respaldado por el SDK de OpenAI (`OPENAI_API_KEY`). Protegido por `JwtAuthGuard` y `RolesGuard`.

| Método | Ruta | Roles Permitidos | Cuerpo (DTO) | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/ai/status` | Todos los roles | — | Retorna `{ available: boolean }` indicando si el servicio de IA está configurado y disponible. |
| `POST` | `/api/ai/suggest-description` | `ESTUDIANTE` | `SuggestDescriptionDto` (`base64Image`, `mimeType?`) | Analiza una imagen de actividad diaria y retorna `{ description }` sugerida. |
| `POST` | `/api/ai/ask` | Todos los roles | `AskDto` (`question`, `context?`) | Asistente contextual autenticado (`askQuestionSecure`), inyectando el contexto del usuario y rol actual. Retorna `{ answer }`. |
| `POST` | `/api/ai/pre-verify` | `ESTUDIANTE` | `PreVerifyDto` (`documentName`, `base64Image`, `studentName?`, `systemHours?`) | Ejecuta una pre-verificación visual de un documento antes de su carga formal. |
| `POST` | `/api/ai/risk-assessment` | `COORDINADOR` | `RiskAssessmentDto` (`healthScore`, `docsApproved`, `docsTotal`, `hoursDone`, `hoursTotal`, `daysActive`) | Genera un análisis de riesgo académico sobre el avance de una práctica. Retorna `{ analysis }`. |

---

## 5. Analíticas, Configuración, Logs, Salud y Mantenimiento

### 5.1 Analíticas (`/api/analytics`)
Controlador: [analytics.controller.ts](../../api-emitesis/src/analytics/analytics.controller.ts).

| Método | Ruta | Roles | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/stats` | `ADMIN` | Estadísticas globales del sistema para el panel de administración. |
| `GET` | `/api/analytics/health-series` | `ADMIN` | Serie temporal de salud y actividad del sistema. |

### 5.2 Configuraciones Dinámicas (`/api/settings`)
Controlador: [settings.controller.ts](../../api-emitesis/src/settings/settings.controller.ts).

| Método | Ruta | Roles | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/settings` | `ADMIN` | — | Lista todas las claves de `SystemSetting`. |
| `GET` | `/api/settings/careers` | `ADMIN`, `COORDINADOR` | — | Lista carreras del instituto vía `SettingsService`. |
| `GET` | `/api/settings/:key` | Todos los roles | Param: `key` | Obtiene el valor de una clave específica (ej. `attendance_radius_meters`, `document_max_size_mb`). |
| `PATCH` | `/api/settings/:key` | `ADMIN` | Param: `key`, Body: `UpdateSettingDto` | Modifica en caliente el valor de una configuración. |

### 5.3 Bitácora del Sistema (`/api/system-logs`)
Controlador: [system-logs.controller.ts](../../api-emitesis/src/system-logs/system-logs.controller.ts).

| Método | Ruta | Roles | Parámetros Query | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/system-logs` | `ADMIN` | `page=1`, `limit=50`, `level?`, `category?` | Consulta paginada y filtrable de registros `SystemLog`. |

### 5.4 Salud del Servidor y Estado Raíz (`/api`, `/api/health`)
Controladores: [app.controller.ts](../../api-emitesis/src/app.controller.ts) y [health.controller.ts](../../api-emitesis/src/health/health.controller.ts).

| Método | Ruta | Auth | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api` | **Público** | Endpoint raíz de estado básico (`AppController.getHello`). |
| `GET` | `/api/health` | **Público** | Verifica disponibilidad del servicio y base de datos. Consumido por el `healthcheck` de Docker Compose en producción. |

### 5.5 Mantenimiento en Caliente (`/api/maintenance`)
Controlador: [maintenance.controller.ts](../../api-emitesis/src/maintenance/maintenance.controller.ts).

| Método | Ruta | Roles | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/maintenance/cleanup-orphaned-files` | `ADMIN` | Detecta y elimina archivos en disco dentro de `uploads/` sin referencia activa en base de datos. |
| `POST` | `/api/maintenance/backup-db` | `ADMIN` | Dispara un respaldo manual de la base de datos PostgreSQL. |

---

## 6. Navegación Relacionada

- [API de Documentos y Evaluación](./04-api-documentos-y-evaluacion.md)
- [WebSockets y Tiempo Real](./06-websockets-y-tiempo-real.md)
- [Operación en VPS y Mantenimiento](../06-devops-operaciones-y-calidad/04-operacion-vps-y-mantenimiento.md)
