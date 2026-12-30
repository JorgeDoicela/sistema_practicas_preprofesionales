# Especificación API — Gestión Académica, Prácticas y Seguimiento

Catálogo verificado de endpoints REST para los módulos `careers`, `agreements`, `internships`, `attendance`, `absences` y `monitoring`. Todos los controladores están protegidos globalmente por `JwtAuthGuard` y `RolesGuard` bajo el prefijo `/api`.

---

## 1. Carreras (`/api/careers`)

Controlador: [careers.controller.ts](../../api-emitesis/src/careers/careers.controller.ts).

| Método | Ruta | Roles Permitidos | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/careers` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | — | Lista todas las carreras registradas con su modalidad y configuración JSON. |
| `GET` | `/api/careers/:id` | `ADMIN`, `COORDINADOR` | Param: `id` | Obtiene detalle de una carrera. |
| `POST` | `/api/careers` | `ADMIN` | `CreateCareerDto` | Crea una nueva carrera (restricción única por `name` + `modalidad`). |
| `PUT` | `/api/careers/:id` | `ADMIN` | Param: `id`, Body: `UpdateCareerDto` | Actualiza los datos o configuración de horas de una carrera. |
| `DELETE` | `/api/careers/:id` | `ADMIN` | Param: `id` | Elimina una carrera del catálogo. |

---

## 2. Convenios Institucionales (`/api/agreements`)

Controlador: [agreements.controller.ts](../../api-emitesis/src/agreements/agreements.controller.ts).

| Método | Ruta | Roles Permitidos | Carga / Parámetros | Reglas y Validaciones |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/agreements` | `COORDINADOR` | `multipart/form-data`: `CreateAgreementDto` + archivo `file` obligatorio | Solo admite extensión `.pdf` y tamaño máximo `10 MB`. Almacena en `./uploads/agreements/<timestamp>-<rand>.pdf` y persiste ruta `/uploads/agreements/...`. |
| `GET` | `/api/agreements` | `COORDINADOR` | Query: `page=1`, `limit=10` | Lista paginada de convenios institucionales. |

---

## 3. Asignación y Ciclo de Vida de Prácticas (`/api/internships`)

Controlador: [internships.controller.ts](../../api-emitesis/src/internships/internships.controller.ts).

| Método | Ruta | Roles Permitidos | Parámetros / Cuerpo | Descripción y Controles |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/internships` | `COORDINADOR` | `CreateInternshipDto` | Crea una asignación de práctica e instancia sus ranuras documentales según `DocumentTemplate`. |
| `GET` | `/api/internships` | `COORDINADOR`, `ADMIN` | Query: `page=1`, `limit=10`, `careerId?` | Lista paginada. Si el coordinador tiene `careerId` asignado, filtra automáticamente por su carrera. |
| `GET` | `/api/internships/tutor/:id` | `TUTOR`, `ADMIN` | Param: `id` (tutorId) | Lista las prácticas asignadas al tutor especificado. |
| `GET` | `/api/internships/student/:id` | `ESTUDIANTE`, `ADMIN` | Param: `id` (studentId) | Lista las prácticas del estudiante. Un `ESTUDIANTE` solo puede consultar su propio `id` (`403 Forbidden` en caso contrario). |
| `GET` | `/api/internships/company/:id` | `EMPRESA`, `COORDINADOR` | Param: `id` (companyId) | Lista las prácticas vinculadas a la empresa. |
| `GET` | `/api/internships/:id` | Todos los roles | Param: `id` | Consulta detalle completo de una práctica (validación de pertenencia en servicio). |
| `PATCH` | `/api/internships/:id/locations` | `TUTOR`, `ADMIN`, `COORDINADOR` | Param: `id`, Body: `UpdateLocationsDto` (`locations`) | Configura el arreglo `allowedLocations` (sedes GPS y radios en metros) para geofencing. |
| `PATCH` | `/api/internships/:id/toggle-test` | `EMPRESA`, `ADMIN`, `COORDINADOR` | Param: `id` | Alterna `testEnabled` para habilitar/deshabilitar bypass de geofencing en pruebas. |
| `PATCH` | `/api/internships/:id/status` | `COORDINADOR` | Param: `id`, Body: `{ status, reason? }` | Cambia el estado de la práctica y registra la transición en `InternshipStatusHistory`. |
| `POST` | `/api/internships/:id/sync-sigafi` | `COORDINADOR` | Param: `id` | Invoca `BridgeService.syncStudentData` (sincronización mock con SIGAFI). |

---

## 4. Asistencia Geolocalizada y Evidencias (`/api/attendance`)

Controlador: [attendance.controller.ts](../../api-emitesis/src/attendance/attendance.controller.ts).

| Método | Ruta | Roles Permitidos | Parámetros / Cuerpo | Descripción y Validaciones |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/attendance/check-in` | `ESTUDIANTE` | `RegisterAttendanceDto` (`lat`, `lng`, `checkInPhotoUrl?`, `activityDescription?`) | Registra entrada diaria tras validar práctica activa, geofencing Haversine y unicidad diaria. |
| `POST` | `/api/attendance/check-out` | `ESTUDIANTE` | `RegisterAttendanceDto` (`lat`, `lng`, `checkOutPhotoUrl?`, `activityDescription?`) | Registra salida diaria tras validar geofencing y existencia de entrada sin salida previa. |
| `GET` | `/api/attendance/today-status` | `ESTUDIANTE` | — | Retorna el estado del marcaje del día actual para el estudiante autenticado. |
| `GET` | `/api/attendance/internship/:id` | `TUTOR`, `COORDINADOR`, `ESTUDIANTE`, `EMPRESA` | Param: `id`, Query: `startDate?`, `endDate?` | Lista asistencias de una práctica en un rango de fechas opcional. |
| `GET` | `/api/attendance/internship/:id/summary` | `TUTOR`, `COORDINADOR`, `ESTUDIANTE`, `EMPRESA` | Param: `id` | Calcula y retorna el resumen acumulado de horas válidas de la práctica. |
| `POST` | `/api/attendance/upload-photo` | `ESTUDIANTE` | `multipart/form-data`: campo `file` | Sube fotografía de entrada/salida. Solo `.jpg`, `.jpeg`, `.png`, `.webp`; límite `5 MB`. Retorna `{ url }`. |
| `POST` | `/api/attendance/activity-photo` | `ESTUDIANTE` | `multipart/form-data`: `file`, `attendanceId`, `caption?` | Adjunta evidencia fotográfica de actividad diaria (`ActivityPhoto`). Solo imágenes; límite `5 MB`. |
| `GET` | `/api/attendance/activity-photos/:attendanceId` | `ESTUDIANTE`, `TUTOR`, `COORDINADOR` | Param: `attendanceId` | Lista todas las fotografías de actividad asociadas a un registro de asistencia. |

---

## 5. Gestión de Ausencias (`/api/absences`)

Controlador: [absences.controller.ts](../../api-emitesis/src/absences/absences.controller.ts).

| Método | Ruta | Roles Permitidos | Parámetros / Cuerpo | Descripción y Validaciones |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/absences` | `ESTUDIANTE` | `multipart/form-data`: `CreateAbsenceDto` + `file?` | Registra una ausencia con justificativo opcional (`.pdf`, `.jpg`, `.jpeg`, `.png`; máximo `5 MB`), guardado en `/uploads/absences/`. |
| `GET` | `/api/absences/internship/:id` | `ESTUDIANTE`, `TUTOR`, `COORDINADOR` | Param: `id` | Lista las ausencias registradas para una práctica. |
| `GET` | `/api/absences/pending/tutor` | `TUTOR` | — | Lista las ausencias en estado `PENDIENTE` de los estudiantes asignados al tutor autenticado. |
| `GET` | `/api/absences/all` | `COORDINADOR` | — | Lista global de ausencias para supervisión de coordinación. |
| `PATCH` | `/api/absences/:id/review` | `TUTOR`, `COORDINADOR` | Param: `id`, Body: `ReviewAbsenceDto` | Aprueba o rechaza una ausencia registrando `reviewNotes`, `reviewedById` y `reviewedAt`. |

---

## 6. Visitas de Monitoreo (`/api/monitoring`)

Controlador: [monitoring.controller.ts](../../api-emitesis/src/monitoring/monitoring.controller.ts).

| Método | Ruta | Roles Permitidos | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/monitoring/visits` | `TUTOR`, `ADMIN`, `COORDINADOR` | `CreateVisitDto` | Registra una visita de seguimiento (`PRESENCIAL` o `VIRTUAL`) con observaciones, recomendaciones y evidencia. |
| `GET` | `/api/monitoring/visits/internship/:id` | `TUTOR`, `ADMIN`, `COORDINADOR`, `ESTUDIANTE` | Param: `id` | Consulta el historial de visitas de monitoreo de una práctica. |
| `DELETE` | `/api/monitoring/visits/:id` | `TUTOR`, `ADMIN`, `COORDINADOR` | Param: `id` | Elimina un registro de visita de monitoreo. |

---

## 7. Navegación Relacionada

- [API de Identidad y Seguridad](./02-api-identidad-y-seguridad.md)
- [API de Documentos y Evaluación](./04-api-documentos-y-evaluacion.md)
- [Reglas de Negocio y Flujos de Control](../01-arquitectura/03-reglas-de-negocio-y-flujos.md)
