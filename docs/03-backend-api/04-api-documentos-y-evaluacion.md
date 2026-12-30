# Especificación API — Documentos, Plantillas, Evaluaciones, Certificación y Reportes

Catálogo verificado de endpoints REST para los módulos `document-templates`, `documents`, `evaluations`, `certification`, `export` y `reports` bajo el prefijo global `/api`.

---

## 1. Plantillas de Documentos (`/api/document-templates`)

Controlador: [document-templates.controller.ts](../../api-emitesis/src/document-templates/document-templates.controller.ts). Protegido por `JwtAuthGuard` y `RolesGuard`.

| Método | Ruta | Roles Permitidos | Parámetros / Carga | Descripción y Validaciones |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/document-templates/blank-format-keys` | `COORDINADOR` | — | Retorna `{ keys, protectedKeys }` con los archivos `.docx` disponibles y los formatos institucionales protegidos. |
| `POST` | `/api/document-templates/upload-blank` | `COORDINADOR` | `multipart/form-data`: campo `file` | Sube una plantilla en blanco. Solo admite `.docx` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`); límite `20 MB`. |
| `DELETE` | `/api/document-templates/blank-template` | `COORDINADOR` | Query: `key` (obligatorio) | Elimina un archivo `.docx` de plantilla en blanco no protegido. |
| `GET` | `/api/document-templates` | `COORDINADOR` | Query: `includeInactive?` (`"true"`) | Lista las plantillas registradas en `DocumentTemplate`. |
| `POST` | `/api/document-templates` | `COORDINADOR` | `CreateDocumentTemplateDto` | Crea una nueva plantilla documental (global o por carrera). |
| `PATCH` | `/api/document-templates/:id` | `COORDINADOR` | Param: `id`, Body: `UpdateDocumentTemplateDto` | Modifica nombre, orden, obligatoriedad o clave de archivo de una plantilla. |
| `DELETE` | `/api/document-templates/:id` | `COORDINADOR` | Param: `id` | Elimina una plantilla del catálogo. |

---

## 2. Documentos de Práctica (`/api/documents`)

Controlador: [documents.controller.ts](../../api-emitesis/src/documents/documents.controller.ts). Protegido por `JwtAuthGuard` y `RolesGuard`. Varios endpoints críticos exigen adicionalmente `TwoFactorGuard` (cabecera `x-2fa-code` cuando el usuario tiene 2FA activo).

| Método | Ruta | Roles / Guards Extra | Parámetros / Carga | Descripción y Reglas |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/documents/internship/:id` | `TUTOR`, `COORDINADOR`, `ESTUDIANTE` | Param: `id` (internshipId) | Lista los documentos de la práctica ordenados por `sortOrder` y `createdAt`. |
| `GET` | `/api/documents/:id/versions` | `TUTOR`, `COORDINADOR` | Param: `id` (documentId) | Lista el historial de versiones reemplazadas (`DocumentVersion`) en orden descendente. |
| `GET` | `/api/documents/:id/template` | `ESTUDIANTE`, `COORDINADOR`, `TUTOR` | Param: `id` | Descarga el formato `.docx` asociado. Si existe en `StorageService`, redirige a la URL; si es local, valida contra Path Traversal en `uploads/templates`. |
| `PATCH` | `/api/documents/:id/dates` | `TUTOR`, `COORDINADOR`, `ADMIN` + **`TwoFactorGuard`** | Param: `id`, Body: `UpdateDocumentDatesDto` (`startDate`, `dueDate`) | Configura ventana de entrega (`startDate < dueDate`). Bloqueado en documentos `APROBADO_DEFINITIVO`. |
| `PATCH` | `/api/documents/:id/upload` | `ESTUDIANTE` + **`TwoFactorGuard`** | Param: `id`, `multipart/form-data`: `file` | Límite Multer máximo `50 MB`; validación dinámica según `SystemSetting` (`document_max_size_mb`, por defecto `10 MB`, y `allowed_file_types`, por defecto `pdf`). Archiva versión previa en transacción y cambia estado a `EN_REVISION_TUTOR`. |
| `PATCH` | `/api/documents/:id/review` | `TUTOR` + **`TwoFactorGuard`** | Param: `id`, Body: `ReviewDocumentDto` (`status`, `observations?`, `annotations?`) | Primera revisión por el tutor asignado (`APROBADO_TUTOR` o `RECHAZADO_TUTOR`). Notifica in-app y por correo. |
| `PATCH` | `/api/documents/:id/coordinator-review` | `COORDINADOR` + **`TwoFactorGuard`** | Param: `id`, Body: `ReviewDocumentDto` | Revisión final sobre documentos `APROBADO_TUTOR` hacia `APROBADO_DEFINITIVO` o `RECHAZADO_COORDINADOR` (observaciones obligatorias en rechazo). |
| `PATCH` | `/api/documents/:id/sign` | `COORDINADOR` + **`TwoFactorGuard`** | Param: `id`, Body: `{ reason }` | Aplica firma electrónica institucional (`SignatureService`), genera `signatureKey` (`ISTPET-SIG-...`) y transiciona a `APROBADO_DEFINITIVO`. |
| `PATCH` | `/api/documents/:id/delete-file` | `ESTUDIANTE`, `COORDINADOR` + **`TwoFactorGuard`** | Param: `id` | Elimina la referencia del archivo cargado y revierte el estado a `PENDIENTE` (bloqueado si `APROBADO_DEFINITIVO`). |
| `POST` | `/api/documents/:id/comments` | `TUTOR`, `COORDINADOR`, `ESTUDIANTE` | Param: `id`, Body: `{ content }` | Agrega un comentario al hilo del documento (`DocumentComment`). |
| `GET` | `/api/documents/:id/comments` | `TUTOR`, `COORDINADOR`, `ESTUDIANTE` | Param: `id` | Lista los comentarios asociados al documento. |

---

## 3. Evaluaciones Duales (`/api/evaluations`)

Controlador: [evaluations.controller.ts](../../api-emitesis/src/evaluations/evaluations.controller.ts). Protegido por `JwtAuthGuard` y `RolesGuard`.

| Método | Ruta | Roles Permitidos | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/evaluations` | `EMPRESA`, `COORDINADOR`, `TUTOR` | `CreateEvaluationDto` (`internshipId`, `type`, 5 criterios `1-5`, `observations?`) | Crea o actualiza (`upsert` por `(internshipId, type)`) la evaluación y notifica in-app al estudiante. |
| `GET` | `/api/evaluations/internship/:id` | `EMPRESA`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Param: `id` (internshipId) | Lista las evaluaciones registradas para la práctica con información del evaluador. |
| `GET` | `/api/evaluations/internship/:id/grade` | `ESTUDIANTE`, `TUTOR`, `COORDINADOR` | Param: `id` | Retorna `{ internshipId, grade }` con la nota final ponderada sobre 10 según `SystemSetting`. |

---

## 4. Certificación y Verificación Pública (`/api/certification`)

Controlador: [certification.controller.ts](../../api-emitesis/src/certification/certification.controller.ts).

| Método | Ruta | Auth / Roles | Parámetros | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/certification/verify/:code` | **Público** | Param: `code` (hex 16 caracteres) | Verifica autenticidad del certificado emitido (`isCertificateSlot: true` y `status: APROBADO_DEFINITIVO`). |
| `GET` | `/api/certification/check/:internshipId` | `JwtAuthGuard`, `RolesGuard` (`COORDINADOR`) | Param: `internshipId` | Evalúa las 4 condiciones de elegibilidad y retorna detalle de requisitos faltantes. |
| `POST` | `/api/certification/generate/:internshipId` | `JwtAuthGuard`, `RolesGuard` (`COORDINADOR`) | Param: `internshipId` | Genera el PDF con Handlebars + Puppeteer, lo almacena en `/uploads/certificates/`, asigna `verificationCode`, marca `Internship.status = 'Finalizado'` y notifica al estudiante por correo. |

---

## 5. Exportación y Reportes (`/api/export`, `/api/reports`)

Controladores: [export.controller.ts](../../api-emitesis/src/export/export.controller.ts) y [reports.controller.ts](../../api-emitesis/src/reports/reports.controller.ts). Protegidos por `JwtAuthGuard` y `RolesGuard`.

| Método | Ruta | Roles Permitidos | Parámetros | Tipo de Respuesta |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/export/master-report` | `COORDINADOR` | — | Descarga directa de archivo Excel maestro de prácticas (`ExcelJS`). |
| `GET` | `/api/reports/global-stats` | `COORDINADOR` | Query: `careerId?` | JSON con métricas globales (filtradas por carrera si aplica). |
| `GET` | `/api/reports/export/global/excel` | `COORDINADOR` | — | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (`reporte-global.xlsx`). |
| `GET` | `/api/reports/export/global/pdf` | `COORDINADOR` | — | `application/pdf` (`reporte-global.pdf`) renderizado con `global-report.hbs`. |
| `GET` | `/api/reports/export/attendance/:internshipId/excel` | `ADMIN`, `COORDINADOR`, `TUTOR` | Param: `internshipId` | Excel detallado de asistencias (`asistencia-{internshipId}.xlsx`). |

---

## 6. Navegación Relacionada

- [API de Gestión Académica](./03-api-gestion-academica.md)
- [API de Comunicación, IA y Sistema](./05-api-comunicacion-ia-y-sistema.md)
- [WebSockets y Tiempo Real](./06-websockets-y-tiempo-real.md)
