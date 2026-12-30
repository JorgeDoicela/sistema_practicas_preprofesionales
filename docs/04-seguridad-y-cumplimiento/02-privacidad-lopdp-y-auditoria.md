# Privacidad (LOPDP Ecuador) y Auditoría del Sistema

Este documento detalla los mecanismos técnicos implementados en **Praxis Hub (ISTPET)** para dar soporte al cumplimiento de la **Ley Orgánica de Protección de Datos Personales (LOPDP)** de Ecuador, así como las bitácoras de auditoría transversales del sistema.

---

## 1. Consentimiento Informado y Registro Probatorio (`LopdpLog`)

Implementado en [privacy.service.ts](../../api-emitesis/src/privacy/privacy.service.ts) (`POST /api/privacy/consent`):

1. Rechaza cualquier envío donde `dto.accepted !== true` (`400 BadRequestException`).
2. Actualiza en la tabla `User` los campos `lopdpAccepted = true`, `lopdpAcceptedAt = now()` y `lopdpVersion = dto.version`.
3. Crea un registro inmutable en `LopdpLog` almacenando una instantánea de `userId`, `fullName`, `email`, `ip` (resuelta desde `x-forwarded-for` o `socket.remoteAddress`), `userAgent`, `version` y `acceptedAt`.
4. Los roles `ADMIN` y `COORDINADOR` pueden auditar el historial completo en `GET /api/privacy/admin/logs` (accesible en web en `/admin/privacidad/logs`).

---

## 2. Ejercicio de Derechos ARCO y Portabilidad (`DataRequest`)

El sistema habilita a todo usuario autenticado el ejercicio de los derechos de **Acceso, Rectificación, Cancelación y Oposición** desde `/dashboard/perfil/privacidad` y los endpoints de `/api/privacy`:

| Derecho LOPDP | Implementación Técnica Verificada |
| :--- | :--- |
| **Acceso y Portabilidad (Arts. 18 y 20)** | `GET /api/privacy/my-data` retorna un documento JSON estructurado con: `personalInfo` (perfil y estado de consentimiento), `academicHistory` (prácticas, asistencias y documentos), `rightsRequests`, `chatHistory` (vía `ChatService.getChatDataExport`), marca temporal ISO y aviso legal institucional del ISTPET. Adicionalmente `GET /api/chat/my-data` exporta únicamente la actividad de mensajería. |
| **Rectificación y Oposición** | Radicación de solicitud formal mediante `POST /api/privacy/arco-request` (`type: 'RECTIFICACION' | 'OPOSICION'`), gestionada por `ADMIN` o `COORDINADOR` en `PATCH /api/privacy/admin/requests/:id/respond`. |
| **Cancelación de Mensajes Propios (Art. 22)** | `DELETE /api/chat/messages/:id` permite al remitente realizar borrado lógico (`deletedAt`) dentro de las 24 horas posteriores al envío, preservando la integridad del hilo conversacional. |
| **Cancelación / Anonimización Global (Art. 22)** | Cuando un `ADMIN` o `COORDINADOR` responde una solicitud `DataRequest` con `type === 'CANCELACION'` cambiando su estado a `COMPLETADA`, `PrivacyService.respondToRequest` dispara automáticamente `chatService.anonymizeUserChatData(request.userId)`, marcando `ChatMessage.isAnonymized = true` y anonimizando el contenido histórico del titular. |

### 2.1 Estados de Solicitud ARCO

Las solicitudes `DataRequest` admiten exclusivamente los estados validados en servicio:
- `PENDIENTE` (estado inicial)
- `EN_REVISION`
- `COMPLETADA`
- `RECHAZADA`

---

## 3. Auditoría Transversal del Sistema

El sistema mantiene tres bitácoras independientes en PostgreSQL para asegurar trazabilidad operativa, legal y de comunicaciones:

| Bitácora | Modelo Prisma | Eventos Registrados | Acceso de Consulta |
| :--- | :--- | :--- | :--- |
| **Actividad del Sistema** | `SystemLog` | Peticiones HTTP relevantes, revisiones de documentos, entregas extemporáneas (`LATE_SUBMISSION`), firmas electrónicas (`SignatureService`), vencimientos CRON (`AUTO_COMPLIANCE_TIMEOUT`), alertas de convenios y envíos de chat (`WS /chat#sendMessage`, RF-LOPDP Art. 37). | `GET /api/system-logs` (solo `ADMIN`, vista `/admin/logs`). |
| **Aceptación LOPDP** | `LopdpLog` | Cada aceptación de términos de privacidad con IP, User-Agent y versión de política. | `GET /api/privacy/admin/logs` (`ADMIN`, `COORDINADOR`). |
| **Historial de Correos** | `EmailLog` | Todo correo saliente enviado vía Nodemailer (`to`, `subject`, `status`: `EXITO` / `FALLIDO`, `error`, `metadata`). | Base de datos / auditoría interna. |

---

## 4. Protección de Evidencias Fotográficas y Documentales

Las fotografías de asistencia (`checkInPhoto`, `checkOutPhoto`, `ActivityPhoto`), justificativos médicos de ausencias (`Absence.filePath`), convenios y documentos académicos son datos personales sensibles:
- Se almacenan en disco local dentro del volumen privado `api_uploads_prod` (`/app/uploads`).
- Toda descarga vía `/uploads/*` requiere autenticación JWT válida (`Authorization: Bearer` o cookie `token`), evitando indexación o acceso público por URL directa.
- El acceso a las subcarpetas permitidas está restringido por lista blanca en [main.ts](../../api-emitesis/src/main.ts), impidiendo la exposición de respaldos de base de datos.

---

## 5. Navegación Relacionada

- [Autenticación, RBAC y Hardening](./01-autenticacion-rbac-y-hardening.md)
- [Diccionario de Datos](../02-base-de-datos/02-diccionario-de-datos.md)
- [API de Identidad y Seguridad](../03-backend-api/02-api-identidad-y-seguridad.md)
