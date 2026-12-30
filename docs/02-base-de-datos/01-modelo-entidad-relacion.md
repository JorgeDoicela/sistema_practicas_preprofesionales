# Modelo Entidad-Relación (PostgreSQL / Prisma)

Este documento presenta el modelo de datos relacional de **Praxis Hub (ISTPET)** definido en [schema.prisma](../../api-emitesis/prisma/schema.prisma). La base de datos corre sobre PostgreSQL 15 y contiene **27 modelos (tablas)** y **4 enumeraciones (`enum`)**, organizados en cinco dominios funcionales.

---

## 1. Resumen de Dominios y Entidades

| Dominio | Modelos | Enumeraciones |
| :--- | :--- | :--- |
| **Identidad y Organización** | `User`, `UserCredential`, `Career`, `Company`, `Agreement` | `Role`, `Modalidad` |
| **Prácticas y Seguimiento** | `Internship`, `InternshipStatusHistory`, `Attendance`, `ActivityPhoto`, `Absence`, `MonitoringVisit`, `Evaluation` | `EvaluationType`, `Modalidad` |
| **Gestión Documental** | `DocumentTemplate`, `Document`, `DocumentVersion`, `DocumentComment` | `DocumentStatus` |
| **Comunicación y Notificaciones** | `ChatPermission`, `ChatRoom`, `ChatRoomMember`, `ChatMessage`, `InAppNotification`, `Announcement`, `EmailLog` | `Role` |
| **Auditoría, LOPDP y Configuración** | `SystemLog`, `LopdpLog`, `DataRequest`, `SystemSetting` | Ninguna |

---

## 2. Diagrama ER — Núcleo Académico, Empresas y Prácticas

```mermaid
erDiagram
    Career ||--o{ User : "agrupa"
    Career ||--o{ Internship : "pertenece"
    Career ||--o{ DocumentTemplate : "define"

    Company ||--o{ User : "asocia"
    Company ||--o{ Agreement : "suscribe"
    Company ||--o{ Internship : "recibe"

    User ||--o{ Internship : "student (StudentInternship)"
    User ||--o{ Internship : "tutor (TutorInternship)"
    User ||--o| UserCredential : "passkey WebAuthn"

    Internship ||--o{ InternshipStatusHistory : "historial estados"
    User ||--o{ InternshipStatusHistory : "changedBy"

    Internship ||--o{ Attendance : "asistencias"
    Attendance ||--o{ ActivityPhoto : "evidencias"

    Internship ||--o{ Absence : "ausencias"
    User ||--o{ Absence : "reviewedBy"

    Internship ||--o{ MonitoringVisit : "visitas"

    Internship ||--o{ Evaluation : "evaluaciones (max 1 por tipo)"
    User ||--o{ Evaluation : "evaluator"
```

---

## 3. Diagrama ER — Gestión Documental y Versionado

```mermaid
erDiagram
    Career ||--o{ DocumentTemplate : "plantillas por carrera"
    DocumentTemplate ||--o{ Document : "instancia"
    Internship ||--o{ Document : "documentos de practica"

    Document ||--o{ DocumentVersion : "historial versiones"
    Document ||--o{ DocumentComment : "hilo comentarios"
    User ||--o{ DocumentComment : "autor comentario"
```

---

## 4. Diagrama ER — Comunicación, Privacidad LOPDP y Auditoría

```mermaid
erDiagram
    User ||--o{ ChatRoomMember : "participa"
    ChatRoom ||--o{ ChatRoomMember : "miembros"
    ChatRoom ||--o{ ChatMessage : "mensajes"
    User ||--o{ ChatMessage : "remitente"

    User ||--o{ InAppNotification : "notificaciones"
    User ||--o{ SystemLog : "eventos sistema"
    User ||--o{ LopdpLog : "aceptaciones LOPDP"
    User ||--o{ DataRequest : "solicitudes ARCO"

    ChatPermission {
        uuid id PK
        Role fromRole
        Role toRole
        boolean isEnabled
    }

    Announcement {
        uuid id PK
        string title
        string type
        boolean isActive
    }

    EmailLog {
        uuid id PK
        string to
        string subject
        string status
    }

    SystemSetting {
        uuid id PK
        string key UK
        string value
        string category
    }
```

---

## 5. Políticas de Integridad Referencial (`onDelete`)

Las reglas de borrado declaradas en [schema.prisma](../../api-emitesis/prisma/schema.prisma) siguen dos criterios técnicos:

1. **Borrado en cascada (`Cascade`)** para entidades dependientes sin sentido fuera de su padre:
   - Al eliminar un `Internship` se eliminan sus `Document`, `Attendance`, `Absence`, `Evaluation`, `MonitoringVisit` e `InternshipStatusHistory`.
   - Al eliminar un `Document` se eliminan sus `DocumentVersion` y `DocumentComment`.
   - Al eliminar un `Attendance` se eliminan sus `ActivityPhoto`.
   - Al eliminar una `Company` se eliminan sus `Agreement`.
   - Al eliminar un `User` se eliminan su `UserCredential`, sus `LopdpLog`, `InAppNotification`, `DocumentComment`, `ChatRoomMember` y `ChatMessage`.
   - Al eliminar un `ChatRoom` se eliminan sus `ChatRoomMember` y `ChatMessage`.
2. **Desvinculación segura (`SetNull`)** para preservar registros de auditoría o historial cuando se elimina un actor o catálogo:
   - Explícito en esquema: `SystemLog.userId`, `InternshipStatusHistory.changedById`, `Evaluation.evaluatorId`, `Absence.reviewedById`, `Document.templateId` y `DocumentTemplate.careerId`.
   - Por defecto de Prisma en relaciones opcionales sin cláusula `onDelete` explícita: `User.companyId`, `User.careerId` e `Internship.careerId` (PostgreSQL aplica `SET NULL`).

> [!WARNING]
> Las relaciones obligatorias de `Internship` con `Company` y `User` (`studentId`, `tutorId`) y de `DataRequest` con `User` no especifican `onDelete: Cascade` ni `SetNull`, por lo que PostgreSQL aplica `RESTRICT` / `NO ACTION` por defecto para impedir el borrado accidental de usuarios o empresas con prácticas o solicitudes ARCO vinculadas.

---

## 6. Navegación Relacionada

- [Diccionario de Datos Completo](./02-diccionario-de-datos.md)
- [Migraciones y Estrategia de Seeding](./03-migraciones-y-seeding.md)
- [Reglas de Negocio y Flujos de Control](../01-arquitectura/03-reglas-de-negocio-y-flujos.md)
