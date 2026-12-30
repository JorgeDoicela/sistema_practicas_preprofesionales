# Diccionario de Datos

Especificación exhaustiva de las **4 enumeraciones** y **27 tablas (modelos)** definidas en [schema.prisma](../../api-emitesis/prisma/schema.prisma). Todos los identificadores primarios (`id`) utilizan `String` con generador `@default(uuid())`.

---

## 1. Enumeraciones (`enum`)

| Enum | Valores Permitidos | Uso Principal |
| :--- | :--- | :--- |
| **`Role`** | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE`, `EMPRESA` | `User.role`, `ChatPermission.fromRole`, `ChatPermission.toRole` |
| **`Modalidad`** | `PRESENCIAL`, `SEMIPRESENCIAL`, `EN_LINEA`, `HIBRIDA` | `Career.modalidad`, `Internship.modalidad` |
| **`DocumentStatus`** | `PENDIENTE`, `EN_REVISION_TUTOR`, `APROBADO_TUTOR`, `RECHAZADO_TUTOR`, `APROBADO_DEFINITIVO`, `RECHAZADO_COORDINADOR`, `INCUMPLIDO` | `Document.status` |
| **`EvaluationType`** | `EMPRESARIAL`, `ACADEMICA` | `Evaluation.type` |

---

## 2. Dominio: Identidad y Organización

### 2.1 `User`
Almacena las cuentas del sistema, estado de seguridad (bloqueo, 2FA, WebAuthn, refresh token) y consentimiento LOPDP.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único del usuario. |
| `email` | `String` | No | — | UNIQUE | Correo institucional o corporativo (ASCII). |
| `password` | `String` | No | — | — | Hash BCrypt de la contraseña. |
| `fullName` | `String` | No | — | — | Nombre completo del usuario. |
| `role` | `Role` | No | — | — | Rol RBAC asignado. |
| `isActive` | `Boolean` | No | `true` | — | Indica si la cuenta está habilitada. |
| `failedAttempts` | `Int` | No | `0` | — | Contador de intentos fallidos de inicio de sesión. |
| `lockoutUntil` | `DateTime` | Sí | `null` | — | Fecha/hora hasta la cual la cuenta permanece bloqueada. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación del registro. |
| `companyId` | `String` | Sí | `null` | FK -> `Company.id` | Empresa vinculada (usuarios de rol `EMPRESA`). |
| `careerId` | `String` | Sí | `null` | FK -> `Career.id` | Carrera asociada (estudiantes, tutores, coordinadores). |
| `resetToken` | `String` | Sí | `null` | UNIQUE | Token temporal de recuperación de contraseña. |
| `resetTokenExpires` | `DateTime` | Sí | `null` | — | Expiración del token de recuperación. |
| `twoFactorSecret` | `String` | Sí | `null` | — | Secreto TOTP para autenticación de dos factores. |
| `isTwoFactorEnabled` | `Boolean` | No | `false` | — | Indica si 2FA está activo para el usuario. |
| `webauthnChallenge` | `String` | Sí | `null` | — | Desafío criptográfico temporal para registro/login WebAuthn. |
| `cedula` | `String` | Sí | `null` | UNIQUE | Cédula de identidad ecuatoriana. |
| `phone` | `String` | Sí | `null` | — | Teléfono de contacto. |
| `ciclo` | `String` | Sí | `null` | — | Nivel/ciclo académico del estudiante (ej. `"5to Ciclo"`). |
| `lopdpAccepted` | `Boolean` | No | `false` | — | Estado de aceptación de política de privacidad LOPDP. |
| `lopdpAcceptedAt` | `DateTime` | Sí | `null` | — | Fecha de aceptación de LOPDP. |
| `lopdpVersion` | `String` | Sí | `"1.0"` | — | Versión de la política LOPDP aceptada. |
| `refreshToken` | `String` | Sí | `null` | — | Hash o valor del refresh token activo. |

### 2.2 `UserCredential`
Credenciales WebAuthn (Passkeys / biometría) asociadas 1:1 al usuario.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `userId` | `String` | No | — | UNIQUE, FK -> `User.id` (`Cascade`) | Usuario propietario de la credencial. |
| `credentialId` | `String` | No | — | UNIQUE | Identificador WebAuthn del autenticador. |
| `publicKey` | `String` | No | — | — | Clave pública del autenticador. |
| `counter` | `Int` | No | `0` | — | Contador anti-clonación WebAuthn. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de registro. |

### 2.3 `Career`
Catálogo de carreras del ISTPET con configuración dinámica por modalidad.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `name` | `String` | No | — | UNIQUE compuesto con `modalidad` | Nombre de la carrera. |
| `faculty` | `String` | Sí | `null` | — | Facultad o coordinación académica. |
| `modalidad` | `Modalidad` | No | `PRESENCIAL` | UNIQUE compuesto con `name` | Modalidad oficial de la carrera. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |
| `config` | `Json` | Sí | `{"requiredHours": 160}` | — | Parámetros específicos de la carrera (horas requeridas, etc.). |

### 2.4 `Company`
Entidades receptoras de practicantes.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `ruc` | `String` | No | — | UNIQUE | Registro Único de Contribuyentes. |
| `name` | `String` | No | — | — | Razón social o nombre comercial. |
| `address` | `String` | No | — | — | Dirección física. |
| `representative` | `String` | No | — | — | Representante legal o responsable de convenio. |
| `email` | `String` | No | — | — | Correo de contacto empresarial. |
| `phone` | `String` | Sí | `null` | — | Teléfono de contacto. |
| `city` | `String` | Sí | `null` | — | Ciudad o cantón. |
| `sector` | `String` | Sí | `null` | — | Sector económico o actividad principal. |

### 2.5 `Agreement`
Convenios institucionales suscritos con empresas receptoras.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `companyId` | `String` | No | — | FK -> `Company.id` (`Cascade`) | Empresa suscriptora. |
| `startDate` | `DateTime` | No | — | — | Fecha de inicio de vigencia. |
| `endDate` | `DateTime` | Sí | `null` | — | Fecha de vencimiento (evaluada por CRON diario). |
| `type` | `String` | No | `"GENERAL"` | — | Tipo de convenio (`GENERAL`, `ESPECIFICO`, `MARCO`). |
| `maxInterns` | `Int` | Sí | `1` | — | Cupo máximo de pasantes simultáneos. |
| `filePath` | `String` | No | — | — | Ruta al documento PDF del convenio firmado. |
| `status` | `String` | No | `"Activo"` | — | Estado del convenio (ej. `Activo`, `Vencido`). |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de registro. |

---

## 3. Dominio: Prácticas, Asistencia, Monitoreo y Evaluación

### 3.1 `Internship`
Entidad central que representa la asignación de una práctica preprofesional.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único de la asignación. |
| `studentId` | `String` | No | — | FK -> `User.id` | Estudiante asignado. |
| `tutorId` | `String` | No | — | FK -> `User.id` | Tutor académico asignado. |
| `companyId` | `String` | No | — | FK -> `Company.id` | Empresa receptora. |
| `careerId` | `String` | Sí | `null` | FK -> `Career.id` | Carrera a la que corresponde la práctica. |
| `startDate` | `DateTime` | No | — | — | Fecha de inicio de la práctica. |
| `endDate` | `DateTime` | Sí | `null` | — | Fecha de finalización prevista o efectiva. |
| `totalHours` | `Int` | No | — | — | Meta total de horas requeridas. |
| `modalidad` | `Modalidad` | No | `PRESENCIAL` | — | Modalidad de ejecución de la práctica. |
| `location` | `String` | Sí | `null` | — | Descripción libre del lugar físico o virtual. |
| `activityDescription` | `String` | Sí | `null` | — | Resumen general de actividades asignadas. |
| `lat` | `Float` | Sí | `null` | — | Latitud legacy de la sede principal. |
| `lng` | `Float` | Sí | `null` | — | Longitud legacy de la sede principal. |
| `allowedLocations` | `Json` | Sí | `null` | — | Arreglo JSON de sedes permitidas `[{label, lat, lng, radiusM?}]`. |
| `testEnabled` | `Boolean` | No | `false` | — | Si es `true`, omite la validación de geofencing en asistencia. |
| `status` | `String` | No | `"En Proceso"` | — | Estado operativo (`En Proceso`, `Activo`, `Finalizado`, `Suspendida`, `Retirada`, etc.). |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |

### 3.2 `InternshipStatusHistory`
Trazabilidad histórica de cambios de estado de una práctica.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `internshipId` | `String` | No | — | FK -> `Internship.id` (`Cascade`), INDEX | Práctica afectada. |
| `oldStatus` | `String` | Sí | `null` | — | Estado anterior. |
| `newStatus` | `String` | No | — | — | Nuevo estado asignado. |
| `changedById` | `String` | Sí | `null` | FK -> `User.id` (`SetNull`) | Usuario que ejecutó el cambio. |
| `reason` | `String` | Sí | `null` | — | Justificación del cambio de estado. |
| `createdAt` | `DateTime` | No | `now()` | INDEX | Marca temporal del cambio. |

### 3.3 `Attendance`
Registro diario de asistencia con geolocalización y evidencias fotográficas.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `internshipId` | `String` | No | — | FK -> `Internship.id` (`Cascade`) | Práctica asociada. |
| `checkIn` | `DateTime` | No | — | — | Fecha y hora de entrada. |
| `checkOut` | `DateTime` | Sí | `null` | — | Fecha y hora de salida. |
| `lat` | `Float` | No | — | — | Latitud capturada en el check-in. |
| `lng` | `Float` | No | — | — | Longitud capturada en el check-in. |
| `distanceKm` | `Float` | Sí | `null` | — | Distancia calculada (km) a la sede autorizada más cercana. |
| `checkInPhoto` | `String` | Sí | `null` | — | Ruta a la fotografía de entrada. |
| `checkOutPhoto` | `String` | Sí | `null` | — | Ruta a la fotografía de salida. |
| `activityDescription` | `String` | Sí | `null` | — | Descripción de actividades realizadas en la jornada. |

### 3.4 `ActivityPhoto`
Evidencias fotográficas complementarias vinculadas a una jornada de asistencia.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `attendanceId` | `String` | No | — | FK -> `Attendance.id` (`Cascade`) | Registro de asistencia padre. |
| `photoUrl` | `String` | No | — | — | Ruta o URL de la fotografía. |
| `caption` | `String` | Sí | `null` | — | Pie de foto o descripción breve. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de carga. |

### 3.5 `Absence`
Solicitudes de justificación de ausencias durante la práctica.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `internshipId` | `String` | No | — | FK -> `Internship.id` (`Cascade`), INDEX | Práctica asociada. |
| `date` | `DateTime` | No | — | INDEX | Fecha de la ausencia. |
| `reason` | `String` | No | — | — | Motivo declarado por el estudiante. |
| `type` | `String` | No | `"ENFERMEDAD"` | — | Clasificación (`ENFERMEDAD`, `PERSONAL`, `LABORAL`, `OTRA`). |
| `filePath` | `String` | Sí | `null` | — | Ruta al justificativo (ej. certificado médico). |
| `status` | `String` | No | `"PENDIENTE"` | — | Estado de revisión (`PENDIENTE`, `APROBADA`, `RECHAZADA`). |
| `reviewNotes` | `String` | Sí | `null` | — | Observaciones del revisor. |
| `reviewedById` | `String` | Sí | `null` | FK -> `User.id` (`SetNull`) | Tutor o coordinador revisor. |
| `reviewedAt` | `DateTime` | Sí | `null` | — | Fecha de revisión. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |
| `updatedAt` | `DateTime` | No | `@updatedAt` | — | Última actualización. |

### 3.6 `MonitoringVisit`
Registro de visitas de seguimiento presencial o virtual realizadas por el tutor.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `internshipId` | `String` | No | — | FK -> `Internship.id` (`Cascade`), INDEX | Práctica supervisada. |
| `date` | `DateTime` | No | — | — | Fecha de la visita. |
| `type` | `String` | No | `"PRESENCIAL"` | — | Modalidad de la visita (`PRESENCIAL`, `VIRTUAL`). |
| `location` | `String` | Sí | `null` | — | Ubicación física o enlace de reunión. |
| `observations` | `String` | No | — | — | Hallazgos de la visita. |
| `recommendations` | `String` | Sí | `null` | — | Recomendaciones emitidas. |
| `evidenceUrl` | `String` | Sí | `null` | — | Ruta a archivo de evidencia. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de registro. |
| `updatedAt` | `DateTime` | No | `@updatedAt` | — | Última actualización. |

### 3.7 `Evaluation`
Evaluaciones duales (`EMPRESARIAL` y `ACADEMICA`) con rúbrica de 5 criterios en escala 1–5.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `internshipId` | `String` | No | — | FK -> `Internship.id` (`Cascade`), UNIQUE con `type`, INDEX | Práctica evaluada. |
| `type` | `EvaluationType` | No | `EMPRESARIAL` | UNIQUE con `internshipId` | Tipo de evaluación (`EMPRESARIAL` o `ACADEMICA`). |
| `evaluatorId` | `String` | Sí | `null` | FK -> `User.id` (`SetNull`), INDEX | Usuario que registró la evaluación. |
| `punctuality` | `Int` | No | `0` | — | Puntualidad (1–5). |
| `teamwork` | `Int` | No | `0` | — | Trabajo en equipo (1–5). |
| `technicalSkills` | `Int` | No | `0` | — | Habilidades técnicas (1–5). |
| `proactivity` | `Int` | No | `0` | — | Proactividad (1–5). |
| `attitude` | `Int` | No | `0` | — | Actitud y ética profesional (1–5). |
| `observations` | `String` | Sí | `null` | — | Comentarios cualitativos. |
| `status` | `String` | No | `"PENDIENTE"` | — | Estado (`PENDIENTE`, `COMPLETADO`). |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |
| `updatedAt` | `DateTime` | No | `@updatedAt` | — | Última actualización. |

---

## 4. Dominio: Gestión Documental

### 4.1 `DocumentTemplate`
Catálogo maestro de plantillas documentales (globales o específicas por carrera) que se instancian al asignar una práctica.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `name` | `String` | No | — | — | Nombre del entregable documental. |
| `sortOrder` | `Int` | No | `0` | INDEX compuesto `(isActive, sortOrder)` | Orden de presentación. |
| `isActive` | `Boolean` | No | `true` | INDEX compuesto `(isActive, sortOrder)` | Indica si la plantilla se instancia en nuevas prácticas. |
| `isRequired` | `Boolean` | No | `true` | — | Define si es obligatorio para la elegibilidad de certificación. |
| `isCertificateSlot` | `Boolean` | No | `false` | — | Marca la ranura reservada para el certificado final del sistema. |
| `blankFileKey` | `String` | Sí | `null` | — | Nombre de archivo descargable del formato en blanco. |
| `careerId` | `String` | Sí | `null` | FK -> `Career.id` (`SetNull`), INDEX | Si es `null`, aplica globalmente a todas las carreras. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |
| `updatedAt` | `DateTime` | No | `@updatedAt` | — | Última actualización. |

### 4.2 `Document`
Instancia documental vinculada a una práctica específica, con soporte de revisión, anotaciones JSON, firma electrónica y código de verificación QR.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `internshipId` | `String` | No | — | FK -> `Internship.id` (`Cascade`), INDEX `(internshipId, sortOrder)` | Práctica propietaria. |
| `name` | `String` | No | — | — | Nombre del documento. |
| `filePath` | `String` | Sí | `null` | — | Ruta al archivo PDF/DOCX actual. |
| `status` | `DocumentStatus` | No | `PENDIENTE` | — | Estado actual en la máquina de estados. |
| `observations` | `String` | Sí | `null` | — | Observaciones de la última revisión. |
| `startDate` | `DateTime` | Sí | `null` | — | Fecha de apertura para descarga y entrega. |
| `dueDate` | `DateTime` | Sí | `null` | — | Fecha límite de entrega. |
| `submittedAt` | `DateTime` | Sí | `null` | — | Fecha/hora de última carga por el estudiante. |
| `reviewedAt` | `DateTime` | Sí | `null` | — | Fecha/hora de última revisión o emisión. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |
| `templateId` | `String` | Sí | `null` | FK -> `DocumentTemplate.id` (`SetNull`), INDEX | Plantilla origen. |
| `isRequired` | `Boolean` | No | `true` | — | Obligatoriedad para certificación. |
| `isCertificateSlot` | `Boolean` | No | `false` | — | Indica si corresponde al certificado de culminación. |
| `blankFileKey` | `String` | Sí | `null` | — | Clave del formato descargable. |
| `sortOrder` | `Int` | No | `0` | INDEX `(internshipId, sortOrder)` | Orden visual. |
| `reviewAnnotations` | `Json` | Sí | `null` | — | Anotaciones visuales sobre el PDF (resaltados/comentarios). |
| `isDigitallySigned` | `Boolean` | No | `false` | — | Bandera de firma electrónica. |
| `signatureDate` | `DateTime` | Sí | `null` | — | Fecha de firma electrónica. |
| `signatureKey` | `String` | Sí | `null` | — | Hash o referencia del sello de firma. |
| `verificationCode` | `String` | Sí | `null` | UNIQUE | Código hexadecimal de 16 caracteres para verificación pública QR. |

### 4.3 `DocumentVersion`
Historial inmutable de archivos reemplazados al subir nuevas iteraciones de un documento.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `documentId` | `String` | No | — | FK -> `Document.id` (`Cascade`), INDEX | Documento padre. |
| `filePath` | `String` | No | — | — | Ruta del archivo histórico reemplazado. |
| `observations` | `String` | Sí | `null` | — | Observaciones vigentes al momento del reemplazo. |
| `createdAt` | `DateTime` | No | `now()` | INDEX | Fecha de archivado. |

### 4.4 `DocumentComment`
Hilo de comentarios de retroalimentación académica por documento.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `documentId` | `String` | No | — | FK -> `Document.id` (`Cascade`), INDEX | Documento comentado. |
| `userId` | `String` | No | — | FK -> `User.id` (`Cascade`) | Autor del comentario. |
| `content` | `String` | No | — | — | Texto del comentario. |
| `createdAt` | `DateTime` | No | `now()` | INDEX | Fecha de publicación. |

---

## 5. Dominio: Comunicación, Notificaciones y Anuncios

### 5.1 `ChatPermission`
Matriz dirigida de permisos de mensajería entre pares de roles.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `fromRole` | `Role` | No | — | UNIQUE con `toRole` | Rol emisor. |
| `toRole` | `Role` | No | — | UNIQUE con `fromRole` | Rol receptor. |
| `isEnabled` | `Boolean` | No | `false` | — | Habilita o bloquea el canal entre ambos roles. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |
| `updatedAt` | `DateTime` | No | `@updatedAt` | — | Última modificación. |

### 5.2 `ChatRoom`
Sala de conversación directa (1:1) o grupal.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único de sala. |
| `name` | `String` | Sí | `null` | — | Nombre opcional de la sala grupal. |
| `isGroup` | `Boolean` | No | `false` | — | Distingue chat 1:1 de sala grupal. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |

### 5.3 `ChatRoomMember`
Tabla de asociación entre salas de chat y usuarios participantes.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `roomId` | `String` | No | — | FK -> `ChatRoom.id` (`Cascade`), UNIQUE con `userId` | Sala. |
| `userId` | `String` | No | — | FK -> `User.id` (`Cascade`), UNIQUE con `roomId` | Participante. |
| `joinedAt` | `DateTime` | No | `now()` | — | Fecha de ingreso a la sala. |

### 5.4 `ChatMessage`
Mensajes enviados en salas de chat con soporte de borrado lógico y anonimización LOPDP.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `roomId` | `String` | No | — | FK -> `ChatRoom.id` (`Cascade`), INDEX `(roomId, createdAt DESC)` | Sala destino. |
| `senderId` | `String` | No | — | FK -> `User.id` (`Cascade`), INDEX `(senderId, isAnonymized)` | Usuario remitente. |
| `content` | `String` | No | — | — | Contenido textual del mensaje. |
| `readAt` | `DateTime` | Sí | `null` | — | Marca temporal de lectura. |
| `createdAt` | `DateTime` | No | `now()` | INDEX `(roomId, createdAt DESC)` | Fecha de envío. |
| `deletedAt` | `DateTime` | Sí | `null` | — | Borrado lógico por el remitente. |
| `isAnonymized` | `Boolean` | No | `false` | INDEX `(senderId, isAnonymized)` | Marca de anonimización tras solicitud ARCO-Cancelación. |

### 5.5 `InAppNotification`
Notificaciones internas en tiempo real entregadas al usuario en la interfaz web.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `userId` | `String` | No | — | FK -> `User.id` (`Cascade`), INDEX | Destinatario. |
| `title` | `String` | No | — | — | Título breve de la notificación. |
| `message` | `String` | No | — | — | Cuerpo descriptivo. |
| `type` | `String` | No | `"INFO"` | — | Nivel visual (`INFO`, `SUCCESS`, `WARNING`, `ERROR`). |
| `isRead` | `Boolean` | No | `false` | — | Estado de lectura. |
| `link` | `String` | Sí | `null` | — | Ruta interna de redirección (ej. `/dashboard/documentos`). |
| `createdAt` | `DateTime` | No | `now()` | INDEX | Fecha de emisión. |

### 5.6 `Announcement`
Anuncios institucionales globales publicados por administración.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `title` | `String` | No | — | — | Encabezado del anuncio. |
| `content` | `String` | No | — | — | Mensaje completo. |
| `type` | `String` | No | `"INFO"` | — | Severidad (`INFO`, `WARNING`, `SUCCESS`, `DANGER`). |
| `isActive` | `Boolean` | No | `true` | — | Control de visibilidad. |
| `startDate` | `DateTime` | No | `now()` | — | Inicio de publicación. |
| `endDate` | `DateTime` | Sí | `null` | — | Fin de publicación. |
| `userId` | `String` | Sí | `null` | — | Identificador del administrador creador (sin FK formal). |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de creación. |

### 5.7 `EmailLog`
Auditoría de correos salientes enviados mediante Nodemailer.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `to` | `String` | No | — | — | Dirección de correo destinataria. |
| `subject` | `String` | No | — | — | Asunto del correo. |
| `status` | `String` | No | — | — | Resultado del envío (`EXITO`, `FALLIDO`). |
| `error` | `String` | Sí | `null` | — | Detalle de error SMTP en caso de fallo. |
| `sentAt` | `DateTime` | No | `now()` | — | Marca temporal del intento. |
| `metadata` | `Json` | Sí | `null` | — | Identificadores de negocio asociados. |

---

## 6. Dominio: Auditoría, Privacidad LOPDP y Configuración

### 6.1 `SystemLog`
Bitácora general de actividad HTTP, autenticación y eventos autónomos del sistema.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `createdAt` | `DateTime` | No | `now()` | INDEX `(createdAt DESC)` | Fecha y hora del evento. |
| `level` | `String` | No | — | — | Severidad (`INFO`, `WARN`, `ERROR`). |
| `category` | `String` | No | — | INDEX | Categoría (`HTTP`, `AUTH`, `SYSTEM`). |
| `message` | `String` | No | — | — | Descripción del evento. |
| `method` | `String` | Sí | `null` | — | Método HTTP cuando aplica. |
| `path` | `String` | Sí | `null` | — | Ruta solicitada. |
| `statusCode` | `Int` | Sí | `null` | — | Código de estado HTTP. |
| `userId` | `String` | Sí | `null` | FK -> `User.id` (`SetNull`) | Actor autenticado. |
| `actorEmail` | `String` | Sí | `null` | — | Correo del actor. |
| `ip` | `String` | Sí | `null` | — | Dirección IP de origen. |
| `durationMs` | `Int` | Sí | `null` | — | Latencia de procesamiento en milisegundos. |
| `metadata` | `Json` | Sí | `null` | — | Carga estructurada adicional. |

### 6.2 `LopdpLog`
Registro probatorio de aceptación de políticas de protección de datos personales.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `userId` | `String` | No | — | FK -> `User.id` (`Cascade`), INDEX | Titular de datos. |
| `fullName` | `String` | No | — | — | Instantánea del nombre completo al aceptar. |
| `email` | `String` | No | — | — | Instantánea del correo al aceptar. |
| `ip` | `String` | Sí | `null` | — | IP desde la que se otorgó el consentimiento. |
| `userAgent` | `String` | Sí | `null` | — | Agente de navegador. |
| `version` | `String` | No | `"1.0"` | — | Versión de la política aceptada. |
| `acceptedAt` | `DateTime` | No | `now()` | INDEX | Fecha y hora de aceptación. |

### 6.3 `DataRequest`
Solicitudes formales de derechos ARCO (Acceso, Rectificación, Cancelación, Oposición) conforme a la LOPDP.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `userId` | `String` | No | — | FK -> `User.id` | Solicitante. |
| `type` | `String` | No | — | — | Derecho ejercido (`ACCESO`, `RECTIFICACION`, `CANCELACION`, `OPOSICION`). |
| `details` | `String` | Sí | `null` | — | Detalle de la solicitud. |
| `status` | `String` | No | `"PENDIENTE"` | — | Estado (`PENDIENTE`, `EN_REVISION`, `COMPLETADA`, `RECHAZADA`). |
| `response` | `String` | Sí | `null` | — | Respuesta oficial emitida por el administrador. |
| `createdAt` | `DateTime` | No | `now()` | — | Fecha de radicación. |
| `updatedAt` | `DateTime` | No | `@updatedAt` | — | Última actualización. |

### 6.4 `SystemSetting`
Parámetros globales clave-valor modificables en caliente desde administración.

| Columna | Tipo | Nulo | Por Defecto | Restricciones / FK | Descripción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `String` | No | `uuid()` | PK | Identificador único. |
| `key` | `String` | No | — | UNIQUE | Clave única del parámetro (ej. `attendance_radius_meters`, `eval_weight_business`). |
| `value` | `String` | No | — | — | Valor serializado como texto. |
| `description` | `String` | Sí | `null` | — | Descripción funcional del parámetro. |
| `category` | `String` | No | `"GENERAL"` | — | Agrupación (`GENERAL`, `GPS`, `EMAIL`, `AUTH`). |
| `updatedAt` | `DateTime` | No | `@updatedAt` | — | Última modificación. |

---

## 7. Navegación Relacionada

- [Modelo Entidad-Relación](./01-modelo-entidad-relacion.md)
- [Migraciones y Estrategia de Seeding](./03-migraciones-y-seeding.md)
- [Privacidad LOPDP y Auditoría](../04-seguridad-y-cumplimiento/02-privacidad-lopdp-y-auditoria.md)
