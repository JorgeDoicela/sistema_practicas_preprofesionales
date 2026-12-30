# Servicios HTTP, Gestión de Estado y Tiempo Real (`web-emitesis`)

Este documento detalla la capa de consumo de API (`src/services/`), la gestión de tokens y refresco automático, los providers de contexto React, los hooks personalizados y el sistema de internacionalización (`src/i18n/`).

---

## 1. Cliente HTTP Centralizado y Gestión de Sesión

Implementado en [api-base.ts](../../web-emitesis/src/lib/api-base.ts) y [auth.service.ts](../../web-emitesis/src/services/auth.service.ts):

- **URL Base (`API_URL`):** `process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000/api"` (usa `127.0.0.1` en local para evitar resoluciones IPv6 fallidas de `localhost`).
- **Persistencia dual de sesión (`persistSessionTokens`):** Al iniciar sesión o refrescar tokens, almacena `token`, `refresh_token` y `user` en `localStorage` y replica `token` y `user` en cookies (`sameSite: 'strict'`, `secure` automático bajo HTTPS) para que el `middleware.ts` de Next.js y el middleware JWT de `/uploads/*` puedan leer la sesión.
- **Notificación reactiva (`AUTH_TOKEN_UPDATED_EVENT`):** Dispara el evento de ventana `auth:token-updated` para que los providers de Socket.io reconecten automáticamente con el nuevo token sin recargar la página.
- **Interceptores Axios (`api`):**
  - **Request:** Inyecta automáticamente `Authorization: Bearer <token>` desde `localStorage`.
  - **Response / `getValidAccessToken()`:** Verifica expiración JWT (`lib/jwt.ts`) y ejecuta renovación contra `POST /api/auth/refresh` cuando el access token caduca, preservando compatibilidad con el envoltorio `{ success, data }` de `TransformInterceptor`.

---

## 2. Catálogo de Servicios HTTP (`src/services/`)

Existen **21 módulos de servicio** mapeados 1:1 con los dominios del backend (`api-emitesis`):

| Archivo de Servicio | Endpoints Consumidos | Responsabilidad |
| :--- | :--- | :--- |
| `auth.service.ts` | `/api/auth/*`, `/api/auth/2fa/*` | `login`, `registerCompany`, `forgotPassword`, `resetPassword`, `authenticate2FA`, `generate2FA`, `turnOn2FA`, `turnOff2FA`, refresco automático y limpieza de sesión en interceptor `401` sobre instancia Axios `api`. |
| `users.service.ts` | `/api/users/*` | CRUD de usuarios, perfil `/me` e importación masiva Excel. |
| `careers.service.ts` | `/api/careers/*` | Catálogo de carreras y modalidades. |
| `agreements.service.ts` | `/api/agreements/*` | Registro con PDF y listado paginado de convenios. |
| `internships.service.ts` | `/api/internships/*` | Asignación, consultas por rol, sedes GPS, toggle test, cambio de estado y sync SIGAFI. |
| `attendances.service.ts` | `/api/attendance/*` | Check-in, check-out, estado del día, resumen de horas, fotos de marcaje y de actividad. |
| `absences.service.ts` | `/api/absences/*` | Creación con justificativo, consultas por práctica/tutor/coordinador y revisión. |
| `document-templates.service.ts` | `/api/document-templates/*` | Gestión de plantillas y archivos `.docx` en blanco. |
| `documents.service.ts` | `/api/documents/*` | Fechas, descarga de plantillas, carga de versiones, revisión tutor/coordinador, firma y comentarios. |
| `evaluations.service.ts` | `/api/evaluations/*` | Registro de evaluaciones duales y consulta de nota ponderada. |
| `certification.service.ts` | `/api/certification/check/*`, `/api/certification/generate/*` | Chequeo de elegibilidad (`checkEligibility`) y generación de certificado PDF (`generateCertificate`). |
| `monitoring.service.ts` | `/api/monitoring/*` | Registro, consulta y eliminación de visitas de seguimiento. |
| `reports.service.ts` | `/api/reports/*`, `/api/export/*` | Estadísticas globales y descarga binaria de reportes Excel y PDF. |
| `ai.service.ts` | `/api/ai/*` | Estado IA, sugerencia de descripción desde imagen, Copilot `/ask`, pre-verificación y análisis de riesgo. |
| `analytics.service.ts` | `/api/analytics/*` | Métricas administrativas y serie temporal de salud. |
| `announcements.service.ts` | `/api/announcements/*` | CRUD de anuncios globales y consulta de activos. |
| `notifications.service.ts` | `/api/notifications/*` | Notificaciones in-app, contador no leídas y marcado de lectura. |
| `chat-config.service.ts` | `/api/chat/permissions`, `/api/settings/chat_message_retention_days` | Gestión administrativa de permisos entre roles y política de retención de mensajes (salas, contactos, mensajes y no leídos se consumen directamente desde `ChatProvider.tsx`). |
| `privacy.service.ts` | `/api/privacy/*` | Consentimiento LOPDP, portabilidad `my-data`, solicitudes ARCO y bitácora administrativa. |
| `settings.service.ts` | `/api/settings/*` | Lectura y actualización de `SystemSetting`. |
| `maintenance.service.ts` | `/api/maintenance/*` | Limpieza de archivos huérfanos (`cleanupOrphanedFiles`) y respaldo manual de BD (`backupDatabase`). |

---

## 3. Providers de Contexto y Tiempo Real (`src/providers/`)

| Provider | Archivo | Función Técnica |
| :--- | :--- | :--- |
| **`SocketProvider`** | [SocketProvider.tsx](../../web-emitesis/src/providers/SocketProvider.tsx) | Mantiene la conexión Socket.io al namespace `/notifications` usando `auth: { token }`, transportes `['polling', 'websocket']`, hasta 5 reintentos (`2000 ms`). Escucha `newNotification` y muestra alertas `toast` de Sonner con acción de navegación a `data.link`. Reacciona a `AUTH_TOKEN_UPDATED_EVENT` y eventos `storage`. |
| **`ChatProvider`** | [ChatProvider.tsx](../../web-emitesis/src/providers/ChatProvider.tsx) | Gestiona la conexión Socket.io al namespace `/chat`, estado de salas activas, presencia en línea (`userStatusChange`), indicadores de escritura (`typing` / `stopTyping`), mensajes en tiempo real y contador de no leídos. |
| **`ThemeProvider` / `ThemeScript`** | `ThemeProvider.tsx`, `ThemeScript.tsx` | Control de tema claro/oscuro con inyección temprana en `<head>` (`suppressHydrationWarning`) para evitar parpadeo en hidratación SSR. |
| **`LanguageProvider`** | [LanguageProvider.tsx](../../web-emitesis/src/providers/LanguageProvider.tsx) | Provee el contexto de internacionalización consumiendo el índice [index.ts](../../web-emitesis/src/i18n/index.ts) y los diccionarios [es.ts](../../web-emitesis/src/i18n/es.ts) y [en.ts](../../web-emitesis/src/i18n/en.ts) (`src/i18n/`). |
| **`ReCaptchaProviderWrapper`** | [ReCaptchaProviderWrapper.tsx](../../web-emitesis/src/providers/ReCaptchaProviderWrapper.tsx) | Inicializa `react-google-recaptcha-v3` con `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` cuando la clave está definida. |

---

## 4. Hooks Personalizados y Utilidades (`src/hooks/`, `src/lib/`, `src/utils/`)

| Recurso | Archivo | Propósito |
| :--- | :--- | :--- |
| **`useAuth`** | [useAuth.ts](../../web-emitesis/src/hooks/useAuth.ts) | Expone estado de sesión (`user`, `loading`, `role`, `roleLabel`) y banderas/helpers de autorización (`checkRole`, `isManager`, `isAdmin`, `isCoordinador`, `isTutor`, `isEstudiante`, `isEmpresa`). |
| **`useCamera`** | [useCamera.ts](../../web-emitesis/src/hooks/useCamera.ts) | Acceso a `navigator.mediaDevices.getUserMedia` para captura fotográfica de evidencia en asistencias. |
| **`useWebAuthn`** | [useWebAuthn.ts](../../web-emitesis/src/hooks/useWebAuthn.ts) | Orquesta `@simplewebauthn/browser` contra `/api/webauthn/*` para registro y verificación biométrica. |
| **`geolocation-attendance.ts`** | [geolocation-attendance.ts](../../web-emitesis/src/lib/geolocation-attendance.ts) | Captura coordenadas GPS del navegador (`navigator.geolocation`) y normaliza errores de permisos/precisión. |
| **`pdf-review-annotations.ts`** | [pdf-review-annotations.ts](../../web-emitesis/src/lib/pdf-review-annotations.ts) | Serialización y tipado de anotaciones de revisión sobre documentos PDF. |
| **`dashboard-tour-config.ts`** | [dashboard-tour-config.ts](../../web-emitesis/src/lib/dashboard-tour-config.ts) | Definición de pasos del recorrido guiado interactivo inicial del dashboard. |
| **`brand.ts` / `privacy.ts` / `profile-route.ts` / `utils.ts`** | `src/lib/` | Metadatos de marca institucional, constantes/utilidades de privacidad LOPDP, resolución de ruta de perfil por rol y helper `cn` de clases CSS. |
| **`ecuador-validators.ts` / `security.ts`** | `src/utils/` | Validadores de cédula/RUC ecuatorianos y utilidades auxiliares de seguridad en cliente. |

---

## 5. Navegación Relacionada

- [Arquitectura Next.js y Mapa de Rutas](./01-arquitectura-nextjs-y-rutas.md)
- [Componentes UI y Manual Operativo](./03-componentes-ui-y-manual-operativo.md)
- [WebSockets y Tiempo Real (Backend)](../03-backend-api/06-websockets-y-tiempo-real.md)
