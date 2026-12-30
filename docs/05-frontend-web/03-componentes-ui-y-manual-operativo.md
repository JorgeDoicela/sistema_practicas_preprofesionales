# Componentes de Interfaz y Manual Operativo por Rol

Este documento resume la organización de componentes reutilizables en `web-emitesis/src/components/` y describe los flujos operativos reales que ejecuta cada uno de los cinco roles dentro de **Praxis Hub (ISTPET)**.

---

## 1. Organización de Componentes (`src/components/`)

Los componentes React se agrupan en **9 carpetas funcionales**:

| Directorio | Responsabilidad y Componentes Principales | Librerías Clave |
| :--- | :--- | :--- |
| `ui/` | Primitivas reutilizables de confirmación y carga (`DoubleConfirmModal.tsx`, `Skeleton.tsx`) | Tailwind CSS 4, `lucide-react` |
| `navigation/` | Barra de navegación pública (`Navbar.tsx`) y pie de página (`Footer.tsx`) | `lucide-react`, Next.js `Link` |
| `auth/` | Consentimiento obligatorio LOPDP (`PrivacyConsentWrapper.tsx`, `PrivacyConsentOverlay.tsx`) y diálogo 2FA (`TwoFactorModal.tsx`) | Tailwind CSS 4, `lucide-react` |
| `dashboard/` | Layout interno (`DashboardLayout.tsx`), navegación privada (`Sidebar.tsx`, `Navbar.tsx`), campana de notificaciones (`NotificationBell.tsx`), KPIs, gráficas y paneles operativos | `recharts`, `framer-motion`, `SocketProvider` |
| `documents/` | Editor/visor PDF interactivo con capa de anotaciones de revisión (`DocumentPdfReviewEditor.tsx`) | `@react-pdf-viewer/core`, `@react-pdf-viewer/default-layout`, `@react-pdf-viewer/highlight`, `pdfjs-dist` |
| `chat/` | `ChatWidgetLoader`, ventana flotante de mensajería en tiempo real, contactos y estado online | `socket.io-client`, `ChatProvider` |
| `profile/` | Gestión de perfil, cambio de contraseña, activación 2FA (QR TOTP) y registro biométrico WebAuthn | `useWebAuthn` |
| `tour/` | Recorrido guiado contextual para incorporación de nuevos usuarios | `dashboard-tour-config.ts` |
| `shared/` | Mapas reutilizables (`LeafletMap.tsx`, `MapPicker.tsx`) y selectores globales (`LanguageToggle.tsx`, `ThemeToggle.tsx`) | `leaflet`, `ThemeProvider`, `LanguageProvider` |

---

## 2. Manual Operativo por Rol

### 2.1 Flujo del Estudiante (`ESTUDIANTE` — `/dashboard`)

1. **Inicio de sesión y consentimiento LOPDP:** Accede en `/login`. Si es su primer ingreso o existe una nueva versión de política, `PrivacyConsentWrapper` exige aceptar el consentimiento LOPDP (`POST /api/privacy/consent`) antes de operar.
2. **Registro diario de asistencia (`/dashboard/asistencia`):**
   - Otorga permisos de geolocalización y cámara.
   - Captura foto de entrada (`POST /api/attendance/upload-photo`) y ejecuta `check-in` dentro del radio GPS configurado en `allowedLocations`.
   - Opcionalmente adjunta fotografías de actividades diarias (`POST /api/attendance/activity-photo`) y solicita sugerencia de redacción con IA (`POST /api/ai/suggest-description`).
   - Al concluir la jornada, registra `check-out` nuevamente dentro del radio autorizado.
3. **Gestión de ausencias (`/dashboard/ausencias`):** Reporta inasistencias indicando fecha, tipo (`ENFERMEDAD`, `PERSONAL`, `LABORAL`, `OTRA`), motivo y archivo justificativo opcional (PDF/JPG/PNG hasta `5 MB`).
4. **Entregables documentales (`/dashboard/documentos` y `/dashboard/documentos/[id]`):**
   - Descarga el formato `.docx` cuando `ahora >= startDate`.
   - Puede ejecutar una pre-verificación visual con IA (`/api/ai/pre-verify`) antes de subir su archivo.
   - Sube el documento (`PATCH /api/documents/:id/upload`), lo que archiva versiones previas y pasa el estado a `EN_REVISION_TUTOR`.
   - Ante observaciones o rechazos (`RECHAZADO_TUTOR`, `RECHAZADO_COORDINADOR`), consulta anotaciones en el visor PDF, participa en comentarios y sube la versión corregida.
5. **Evaluaciones, Privacidad y Seguridad:** Consulta sus calificaciones en `/dashboard/mi-evaluacion`, configura 2FA/WebAuthn en `/dashboard/perfil` y ejerce derechos ARCO o descarga su portabilidad de datos en `/dashboard/perfil/privacidad`.

### 2.2 Flujo del Tutor Académico (`TUTOR` — `/tutor-academico`)

1. **Supervisión de cartera (`/tutor-academico/estudiantes`):** Visualiza sus estudiantes asignados y accede al expediente individual (`/tutor-academico/estudiantes/[id]`).
2. **Configuración de sedes GPS y fechas documentales:** Define `allowedLocations` (`PATCH /api/internships/:id/locations`) y asigna ventanas de entrega `startDate` / `dueDate` a cada documento (`PATCH /api/documents/:id/dates`).
3. **Primera revisión documental:** Inspecciona entregas en estado `EN_REVISION_TUTOR`, añade anotaciones sobre el PDF y aprueba (`APROBADO_TUTOR`) o rechaza (`RECHAZADO_TUTOR`) con observaciones.
4. **Seguimiento en campo:** Revisa asistencias (`/tutor-academico/asistencia`), aprueba o rechaza ausencias pendientes (`/tutor-academico/ausencias`), registra visitas presenciales o virtuales (`POST /api/monitoring/visits`) y emite la evaluación académica (`ACADEMICA`).

### 2.3 Flujo de la Empresa (`EMPRESA` — `/empresa`)

1. **Seguimiento de pasantes (`/empresa/dashboard` y `/empresa/asistencia`):** Consulta exclusivamente a los estudiantes vinculados a su `companyId` y revisa sus registros diarios de asistencia.
2. **Evaluación empresarial (`/empresa/estudiantes/[id]`):** Califica los 5 criterios de la rúbrica (`punctuality`, `teamwork`, `technicalSkills`, `proactivity`, `attitude` en escala 1–5) y observaciones cualitativas (`POST /api/evaluations` con `type: 'EMPRESARIAL'`).

### 2.4 Flujo del Coordinador (`COORDINADOR` — `/coordinador`)

1. **Convenios y plantillas:** Registra convenios PDF (`/coordinador/convenios`) y administra el catálogo de entregables y formatos `.docx` (`/coordinador/plantillas-documentos`).
2. **Asignación y ciclo de vida:** Crea asignaciones de prácticas (`/coordinador/asignacion`), gestiona cambios de estado con motivo registrado en historial (`PATCH /api/internships/:id/status`) y supervisa ausencias y evaluaciones.
3. **Aprobación final y firma electrónica:** Revisa documentos en estado `APROBADO_TUTOR` para emitir `APROBADO_DEFINITIVO` o `RECHAZADO_COORDINADOR`, o aplica firma electrónica institucional (`PATCH /api/documents/:id/sign`).
4. **Certificación y reportes (`/coordinador/estudiantes`, `/coordinador/reportes`):** Verifica elegibilidad (`GET /api/certification/check/:internshipId`), emite el certificado PDF con código QR (`POST /api/certification/generate/:internshipId`), consulta análisis de riesgo IA y exporta reportes globales Excel/PDF.
5. **Cumplimiento LOPDP:** Comparte acceso a `/admin/privacidad` y `/admin/privacidad/logs` para atender solicitudes ARCO.

### 2.5 Flujo del Administrador (`ADMIN` — `/admin`)

1. **Gobernanza de identidades y catálogo:** Administra usuarios individuales o por carga masiva Excel (`/admin/usuarios`), carreras (`/admin/carreras`), anuncios globales (`/admin/anuncios`) y matriz de permisos de chat (`/admin/chat-config`).
2. **Parámetros en caliente (`/admin/configuracion`):** Ajusta `attendance_radius_meters`, `document_max_size_mb`, `allowed_file_types`, `max_login_attempts`, `lockout_duration_minutes`, `eval_weight_business` y `eval_weight_academic`.
3. **Observabilidad y mantenimiento (`/admin/logs`, `/admin/salud`):** Audita `SystemLog`, inspecciona series de salud, ejecuta limpieza de archivos huérfanos y dispara respaldos manuales de PostgreSQL.

---

## 3. Navegación Relacionada

- [Arquitectura Next.js y Mapa de Rutas](./01-arquitectura-nextjs-y-rutas.md)
- [Servicios, Estado y Tiempo Real](./02-servicios-estado-y-tiempo-real.md)
- [Entorno Local y Estándares de Desarrollo](../06-devops-operaciones-y-calidad/01-entorno-local-y-estandares.md)
