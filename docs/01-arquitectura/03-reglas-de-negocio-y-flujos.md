# Reglas de Negocio y Flujos de Control

Este documento especifica las invariantes de dominio, máquinas de estado, fórmulas de cálculo y procesos autónomos implementados en el backend (`api-emitesis`). Cada regla aquí descrita corresponde al comportamiento verificado en los servicios de código fuente.

---

## 1. Control de Asistencia y Geofencing (Haversine)

Implementado en [attendance.service.ts](../../api-emitesis/src/attendance/attendance.service.ts).

### 1.1 Fórmula de Distancia Geodésica

Para validar la presencia física del estudiante durante el `check-in` y el `check-out`, el backend calcula la distancia ortodrómica entre la posición reportada por el dispositivo $(\phi_1, \lambda_1)$ y cada sede autorizada $(\phi_2, \lambda_2)$ utilizando la fórmula de Haversine con radio terrestre $R = 6371\text{ km}$:

$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)$$

$$d = 2R \cdot \operatorname{atan2}\left(\sqrt{a}, \sqrt{1 - a}\right)$$

### 1.2 Reglas de Validación de Marcaje

1. **Práctica activa obligatoria:** El estudiante debe tener un registro `Internship` con estado `Activo` o `En Proceso`.
2. **Soporte multi-sede (`allowedLocations`):** El sistema evalúa el arreglo JSON `internship.allowedLocations` (`{ label, lat, lng, radiusM }[]`). Si está vacío, recurre a los campos heredados `internship.lat` y `internship.lng`. Si no existe ninguna coordenada configurada, el marcaje es rechazado.
3. **Radio permitido:** Cada sede puede definir su propio `radiusM` (en metros). Si no lo define, se aplica el parámetro global `attendance_radius_meters` de `SystemSetting` (valor por defecto: `250` metros). Basta con que el estudiante se encuentre dentro del radio de al menos una sede autorizada.
4. **Modo de prueba (`testEnabled`):** Si `internship.testEnabled === true`, la validación de geofencing se omite para permitir pruebas controladas.
5. **Unicidad diaria:** Solo se permite **un registro de entrada (`checkIn`) por día calendario** (desde las `00:00:00` locales del servidor).
6. **Secuencia estricta entrada-salida:** El `checkOut` exige un registro de `checkIn` previo en el mismo día con `checkOut === null`, y vuelve a validar el geofencing al momento de marcar salida.
7. **Registro de distancia histórica:** Al crear la asistencia se almacena `distanceKm` con la distancia al punto autorizado más cercano.

```mermaid
sequenceDiagram
    participant E as Estudiante (Web/Movil)
    participant A as AttendanceService
    participant S as SettingsService
    participant DB as PostgreSQL

    E->>A: POST check-in (lat, lng, checkInPhotoUrl, activityDescription)
    A->>DB: Buscar Internship (status IN ['Activo', 'En Proceso'])
    alt Sin practica activa
        A-->>E: 400 BadRequestException
    end
    A->>S: getNumberValue('attendance_radius_meters', 250)
    A->>A: Evaluar Haversine contra allowedLocations
    alt Fuera de radio y !testEnabled
        A-->>E: 400 BadRequestException (distancia en metros a sede mas cercana)
    end
    A->>DB: Verificar existencia de Attendance hoy (checkIn >= 00:00)
    alt Ya existe entrada hoy
        A-->>E: 400 BadRequestException
    end
    A->>DB: INSERT Attendance (distanceKm, checkIn, fotos)
    A-->>E: 201 Registro creado
```

---

## 2. Ciclo de Vida y Máquina de Estados Documental

Implementado en [documents.service.ts](../../api-emitesis/src/documents/documents.service.ts) y [automation.service.ts](../../api-emitesis/src/automation/automation.service.ts).

### 2.1 Estados y Transiciones (`DocumentStatus`)

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE: Creacion de ranura documental
    PENDIENTE --> EN_REVISION_TUTOR: Estudiante sube archivo (uploadDocument)
    PENDIENTE --> INCUMPLIDO: CRON 00:00 (dueDate < ahora)
    INCUMPLIDO --> EN_REVISION_TUTOR: Estudiante sube entrega extemporanea

    EN_REVISION_TUTOR --> APROBADO_TUTOR: Tutor aprueba (reviewDocument)
    EN_REVISION_TUTOR --> RECHAZADO_TUTOR: Tutor rechaza con observaciones
    RECHAZADO_TUTOR --> EN_REVISION_TUTOR: Estudiante sube nueva version

    APROBADO_TUTOR --> APROBADO_DEFINITIVO: Coordinador aprueba (reviewByCoordinator)
    APROBADO_TUTOR --> RECHAZADO_COORDINADOR: Coordinador rechaza (observaciones obligatorias)
    RECHAZADO_COORDINADOR --> EN_REVISION_TUTOR: Estudiante sube nueva version

    APROBADO_DEFINITIVO --> [*]: Inmutable (bloqueado)
```

### 2.2 Invariantes Documentales Verificadas

| Regla | Descripción Técnica |
| :--- | :--- |
| **Inmutabilidad definitiva** | Un documento en estado `APROBADO_DEFINITIVO` no admite modificación de fechas (`updateDates`), descarga de plantilla, carga de nueva versión, nueva revisión ni eliminación del archivo (`deleteDocumentFile`). |
| **Ranura de certificado reservada** | Si `isCertificateSlot === true`, se bloquean la descarga de plantilla y la carga manual por el estudiante; solo `CertificationService` escribe ese registro. |
| **Ventana de entrega y entregas extemporáneas** | Requiere `startDate` y `dueDate` configurados (`startDate < dueDate`). Tanto la descarga de plantilla (`getTemplatePath`) como la carga del archivo están bloqueadas si falta `startDate` o si `ahora < startDate`. Después de `dueDate`, el sistema **permite la entrega** pero la registra en `SystemLog` con `type: 'LATE_SUBMISSION'` y notifica al tutor indicando que es tardía. |
| **Versionado atómico** | Al subir un archivo sobre un documento que ya tenía `filePath`, una transacción Prisma (`$transaction`) archiva primero la ruta anterior en `DocumentVersion` antes de sobrescribir `Document.filePath` y cambiar el estado a `EN_REVISION_TUTOR`. |
| **Aprobación en cascada estricta** | El Coordinador (`reviewByCoordinator`) solo puede actuar si `document.status === 'APROBADO_TUTOR'`. Solo acepta transiciones hacia `APROBADO_DEFINITIVO` o `RECHAZADO_COORDINADOR`. |
| **Observaciones obligatorias en rechazo de Coordinación** | Si el Coordinador elige `RECHAZADO_COORDINADOR` y `observations` está vacío, la operación se rechaza con `400 BadRequestException`. |
| **Notificación multicanal** | Cada carga notifica al tutor por correo; cada revisión del tutor notifica al estudiante in-app y por correo; cada revisión del coordinador notifica al estudiante (in-app y correo) y al tutor (correo). |

---

## 3. Evaluación Dual Ponderada

Implementado en [evaluations.service.ts](../../api-emitesis/src/evaluations/evaluations.service.ts).

1. **Separación de roles evaluadores:**
   - El rol `EMPRESA` solo puede emitir evaluaciones de tipo `EMPRESARIAL` y únicamente para prácticas pertenecientes a su `companyId`.
   - El rol `TUTOR` solo puede evaluar prácticas donde `internship.tutorId === actor.id` (el servicio valida la pertenencia del tutor; la restricción explícita de `type === 'EMPRESARIAL'` se aplica únicamente al rol `EMPRESA`).
2. **Unicidad por tipo (`upsert`):** La clave compuesta `internshipId_type` garantiza como máximo una evaluación académica y una evaluación empresarial por práctica; envíos posteriores actualizan la evaluación existente y mantienen el estado `COMPLETADO`.
3. **Criterios y cálculo de calificación final (escala sobre 10):** Cada evaluación califica 5 dimensiones en escala de `1` a `5`: `punctuality`, `teamwork`, `technicalSkills`, `proactivity` y `attitude`. El promedio simple se escala a base 10 y se pondera mediante `SystemSetting`:

$$\text{Nota}_{\text{tipo}} = \left(\frac{\text{punctuality} + \text{teamwork} + \text{technicalSkills} + \text{proactivity} + \text{attitude}}{5}\right) \times 2$$

$$\text{Nota}_{\text{final}} = \operatorname{round}\Big(\text{Nota}_{\text{EMPRESARIAL}} \cdot w_{\text{business}} + \text{Nota}_{\text{ACADEMICA}} \cdot w_{\text{academic}},\; 2\Big)$$

Los pesos por defecto son `eval_weight_business = 0.5` y `eval_weight_academic = 0.5`, configurables dinámicamente desde `SystemSetting`.

---

## 4. Elegibilidad, Emisión y Verificación de Certificados

Implementado en [certification.service.ts](../../api-emitesis/src/certification/certification.service.ts).

### 4.1 Requisitos Acumulativos de Elegibilidad (`checkEligibility`)

Para que `generateCertificate(internshipId)` proceda, deben cumplirse simultáneamente las 4 condiciones:

1. **Estado válido de la práctica:** `internship.status` no puede ser `Suspendida` ni `Retirada`.
2. **Documentación obligatoria aprobada:** Todos los documentos con `isRequired === true` (excluyendo la ranura `isCertificateSlot` / `"Certificado de culminación"`) deben encontrarse en estado `APROBADO_DEFINITIVO`.
3. **Horas completadas:** `attendanceService.getSummary(internshipId).totalHours >= internship.totalHours`.
4. **Evaluación dual completa:** Deben existir tanto la evaluación `ACADEMICA` como la `EMPRESARIAL`.

### 4.2 Flujo de Generación y Verificación Pública

1. Se compila la plantilla Handlebars `api-emitesis/src/templates/certificate.hbs` con los datos del estudiante, cédula, empresa, tutor, horas y fechas en formato `es-EC`.
2. **Puppeteer** renderiza el HTML a PDF A4 horizontal (`landscape: true`, `printBackground: true`).
3. El PDF se guarda en `certificates/{internshipId}/certificado-{timestamp}.pdf` mediante `StorageService`.
4. Se genera un código de verificación criptográfico de 16 caracteres hexadecimales en mayúsculas (`randomBytes(8).toString('hex').toUpperCase()`), se persiste en `Document.verificationCode` con estado `APROBADO_DEFINITIVO`, se actualiza `Internship.status` a `'Finalizado'` y se notifica al estudiante por correo (`emailService.sendCertificateNotification`).
5. Cualquier tercero puede validar la autenticidad del certificado en la ruta pública `/verificar/[code]`, la cual consulta `verifyCertificate(code)` y retorna únicamente los datos de validación si el registro existe con `isCertificateSlot === true` y `status === 'APROBADO_DEFINITIVO'`.

---

## 5. Tareas Programadas Autónomas (CRON)

Implementado en [automation.service.ts](../../api-emitesis/src/automation/automation.service.ts) mediante `@nestjs/schedule`:

| Tarea | Expresión CRON | Horario | Acción Ejecutada |
| :--- | :--- | :--- | :--- |
| **`handleOverdueDocuments`** | `EVERY_DAY_AT_MIDNIGHT` | `00:00` diario | Busca documentos en estado `PENDIENTE` sin archivo (`filePath: null`) y con `dueDate < ahora`, los actualiza a `INCUMPLIDO`, genera notificación in-app de tipo `ERROR` al estudiante y registra evento `WARN` (`AUTO_COMPLIANCE_TIMEOUT`) en `SystemLog`. |
| **`handleExpiringAgreements`** | `0 8 * * *` | `08:00` diario | Detecta convenios en estado `Activo` cuyo `endDate` vence en los próximos 30 días, notifica in-app (`WARNING`) a todos los usuarios con rol `COORDINADOR` activos y registra alerta en `SystemLog`. |
| **`handleExpiredAgreements`** | `0 9 * * *` | `09:00` diario | Actualiza masivamente (`updateMany`) todos los convenios en estado `Activo` con `endDate < ahora` al estado `Vencido`. |

---

## 6. Navegación Relacionada

- [Arquitectura del Sistema y Diagramas C4](./02-arquitectura-sistema-y-c4.md)
- [Modelo Entidad-Relación](../02-base-de-datos/01-modelo-entidad-relacion.md)
- [API de Documentos y Evaluación](../03-backend-api/04-api-documentos-y-evaluacion.md)
