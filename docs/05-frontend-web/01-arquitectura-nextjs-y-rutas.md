# Arquitectura Frontend Next.js y Mapa de Rutas (`web-emitesis`)

Este documento describe la arquitectura de la aplicación web **Praxis Hub (ISTPET)** (`web-emitesis`, nombre de paquete `web-praxis-hub`), construida sobre **Next.js 16.1.6 (App Router)**, **React 19.2.3** y **Tailwind CSS 4**, incluyendo su configuración de compilación, middleware de sesión, reglas de acceso RBAC y catálogo completo de páginas.

---

## 1. Configuración de Next.js (`next.config.ts`)

Verificado en [next.config.ts](../../web-emitesis/next.config.ts):

- **Compatibilidad de `pdfjs-dist` (`canvas`):** Tanto en Turbopack (`resolveAlias: { canvas: 'events' }`) como en Webpack (`IgnorePlugin` y `alias/fallback: { canvas: false }`), se neutraliza la dependencia nativa `canvas` de Node.js para permitir la renderización de PDFs en navegador con `@react-pdf-viewer`.
- **Rewrite de `/uploads/:path*`:** Redirige internamente las peticiones a `${apiOrigin}/uploads/:path*`, donde `apiOrigin` se resuelve en orden desde `INTERNAL_API_URL`, `NEXT_PUBLIC_API_URL` (sin sufijo `/api`), `http://api:5000` (en producción) o `http://127.0.0.1:5000` (en desarrollo).
- **Redirecciones temporales (`permanent: false`) para compatibilidad de rutas legacy:**
  - `/admin/dashboard`, `/coordinador/dashboard`, `/estudiante/dashboard` -> `/dashboard`
  - `/tutor/dashboard` -> `/tutor-academico/dashboard`
  - `/tutor-empresarial/dashboard` -> `/empresa/dashboard`

---

## 2. Jerarquía de Providers en `RootLayout`

El layout raíz ([layout.tsx](../../web-emitesis/src/app/layout.tsx)) declara `dynamic = "force-dynamic"`, soporte PWA (`manifest.json`, `appleWebApp`) y envuelve la aplicación en el siguiente árbol de proveedores:

```mermaid
flowchart TD
    HTML["html lang='es' + ThemeScript"] --> TP["ThemeProvider"]
    TP --> LP["LanguageProvider (es / en)"]
    LP --> NAV["Navbar"]
    LP --> MAIN["main"]
    LP --> FTR["Footer + Toaster (Sonner)"]
    MAIN --> SP["SocketProvider (/notifications)"]
    SP --> CP["ChatProvider (/chat)"]
    CP --> RC["ReCaptchaProviderWrapper"]
    RC --> PC["PrivacyConsentWrapper (LOPDP)"]
    PC --> CH["children (App Router)"]
    CP --> CW["ChatWidgetLoader"]
```

---

## 3. Middleware de Sesión y Control RBAC en Cliente

El control de acceso en frontend opera en dos niveles complementarios:

1. **Middleware de borde ([middleware.ts](../../web-emitesis/src/middleware.ts)):**
   - Lee las cookies `token` y `user`.
   - Permite sin autenticación los prefijos públicos (`PUBLIC_PREFIXES`: `/`, `/login`, `/olvido-password`, `/reset-password`, `/verificar`, `/nosotros`, `/servicios`, `/privacidad`, `/empresas`, más recursos estáticos).
   - Redirige a usuarios autenticados que visiten `/` o `/login` hacia `ROLE_REDIRECTS[role]`.
   - Redirige a usuarios no autenticados en rutas privadas hacia `/login?callbackUrl=<pathname>`.
   - Inyecta cabeceras HTTP de seguridad (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=(self)`).
2. **Matriz de acceso por rol ([route-access.ts](../../web-emitesis/src/lib/route-access.ts) y [roles.ts](../../web-emitesis/src/constants/roles.ts)):**
   - `canRoleAccessPath(role, pathname)` evalúa expresiones regulares ordenadas de más específica a más general, con política **deny-by-default** para rutas privadas no listadas.
   - Rutas de inicio (`ROLE_REDIRECTS`): `ADMIN` -> `/dashboard`, `COORDINADOR` -> `/admin/privacidad`, `TUTOR` -> `/tutor-academico/dashboard`, `ESTUDIANTE` -> `/dashboard`, `EMPRESA` -> `/empresa/dashboard`.

---

## 4. Mapa Completo de Rutas (`src/app/`)

Inventario verificado de las **45 páginas (`page.tsx`)** existentes en el App Router (9 públicas, 9 `/admin/*`, 8 `/coordinador/*`, 9 `/dashboard/*`, 6 `/tutor-academico/*` y 4 `/empresa/*`):

### 4.1 Rutas Públicas (9 rutas)

| Ruta | Propósito |
| :--- | :--- |
| `/` | Página de aterrizaje institucional de Praxis Hub. |
| `/login` | Inicio de sesión (credenciales, reCAPTCHA v3, flujo 2FA TOTP). |
| `/olvido-password` | Solicitud de restablecimiento de contraseña por correo. |
| `/reset-password` | Definición de nueva contraseña mediante token. |
| `/verificar/[code]` | Verificación pública de autenticidad de certificados emitidos (QR). |
| `/empresas` | Información y acceso para empresas receptoras. |
| `/nosotros` | Información institucional del ISTPET. |
| `/servicios` | Descripción de servicios del sistema de prácticas. |
| `/privacidad` | Política de privacidad y tratamiento de datos LOPDP. |

### 4.2 Portal Administración (`/admin/*` — 9 rutas)

| Ruta | Roles Permitidos | Función |
| :--- | :--- | :--- |
| `/admin/usuarios` | `ADMIN` | CRUD de usuarios e importación masiva desde Excel. |
| `/admin/carreras` | `ADMIN` | Gestión de carreras, modalidades y horas requeridas. |
| `/admin/anuncios` | `ADMIN` | Publicación y control de anuncios globales. |
| `/admin/chat-config` | `ADMIN` | Matriz de permisos de chat entre pares de roles (`ChatPermission`). |
| `/admin/configuracion` | `ADMIN` | Edición en caliente de `SystemSetting` (radio GPS, pesos de evaluación, límites de archivo). |
| `/admin/logs` | `ADMIN` | Visualización paginada y filtrada de `SystemLog`. |
| `/admin/salud` | `ADMIN` | Monitoreo de salud del servidor, series temporales y mantenimiento en caliente. |
| `/admin/privacidad` | `ADMIN`, `COORDINADOR` | Gestión y respuesta a solicitudes ARCO (`DataRequest`). |
| `/admin/privacidad/logs` | `ADMIN`, `COORDINADOR` | Auditoría de aceptaciones LOPDP (`LopdpLog`). |

### 4.3 Portal Coordinación (`/coordinador/*` — 8 rutas)

| Ruta | Roles Permitidos | Función |
| :--- | :--- | :--- |
| `/coordinador/asignacion` | `ADMIN`, `COORDINADOR` | Creación y asignación de prácticas preprofesionales. |
| `/coordinador/convenios` | `ADMIN`, `COORDINADOR` | Registro de convenios con carga de PDF. |
| `/coordinador/convenios/list` | `ADMIN`, `COORDINADOR` | Listado y seguimiento de vigencia de convenios. |
| `/coordinador/estudiantes` | `ADMIN`, `COORDINADOR` | Supervisión de practicantes y emisión de certificados. |
| `/coordinador/ausencias` | `ADMIN`, `COORDINADOR` | Revisión global de ausencias justificadas. |
| `/coordinador/evaluaciones` | `ADMIN`, `COORDINADOR` | Consulta consolidada de evaluaciones duales y notas finales. |
| `/coordinador/plantillas-documentos` | `ADMIN`, `COORDINADOR` | Gestión de `DocumentTemplate` y formatos `.docx` descargables. |
| `/coordinador/reportes` | `ADMIN`, `COORDINADOR` | Estadísticas globales y descarga de reportes Excel/PDF. |

### 4.4 Portal Dashboard / Estudiante (`/dashboard/*` — 9 rutas)

| Ruta | Roles Permitidos | Función |
| :--- | :--- | :--- |
| `/dashboard` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Panel principal adaptativo según rol. |
| `/dashboard/asistencia` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Marcaje GPS (Haversine), captura fotográfica de entrada/salida y fotos de actividad. |
| `/dashboard/ausencias` | `ADMIN`, `ESTUDIANTE` | Registro de ausencias y carga de justificativos. |
| `/dashboard/documentos` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Listado de entregables documentales, estados y fechas. |
| `/dashboard/documentos/[id]` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Visor PDF con anotaciones de revisión, carga de versiones y comentarios. |
| `/dashboard/mi-evaluacion` | `ADMIN`, `ESTUDIANTE` | Consulta de calificaciones académica, empresarial y nota ponderada. |
| `/dashboard/perfil` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Gestión de datos personales, contraseña, 2FA TOTP y Passkey WebAuthn. |
| `/dashboard/perfil/privacidad` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Descarga de portabilidad de datos y radicación de solicitudes ARCO. |
| `/dashboard/configuracion` | `ADMIN`, `COORDINADOR`, `TUTOR`, `ESTUDIANTE` | Preferencias de interfaz (tema, idioma, seguridad). |

### 4.5 Portal Tutor Académico (`/tutor-academico/*` — 6 rutas)

| Ruta | Roles Permitidos | Función |
| :--- | :--- | :--- |
| `/tutor-academico/dashboard` | `ADMIN`, `TUTOR` | Resumen de estudiantes asignados y pendientes de revisión. |
| `/tutor-academico/estudiantes` | `ADMIN`, `TUTOR` | Listado de practicantes bajo tutoría. |
| `/tutor-academico/estudiantes/[id]` | `ADMIN`, `TUTOR` | Expediente individual: sedes GPS, documentos, visitas de monitoreo y evaluación académica. |
| `/tutor-academico/asistencia` | `ADMIN`, `TUTOR` | Supervisión de asistencias y evidencias de sus estudiantes. |
| `/tutor-academico/ausencias` | `ADMIN`, `TUTOR` | Aprobación o rechazo de ausencias pendientes. |
| `/tutor-academico/perfil` | `ADMIN`, `TUTOR` | Perfil y configuración de seguridad del tutor. |

### 4.6 Portal Empresa (`/empresa/*` — 4 rutas)

| Ruta | Roles Permitidos | Función |
| :--- | :--- | :--- |
| `/empresa/dashboard` | `ADMIN`, `EMPRESA` | Panel de seguimiento de pasantes activos en la empresa. |
| `/empresa/asistencia` | `ADMIN`, `EMPRESA` | Visualización de marcajes diarios de practicantes asignados. |
| `/empresa/estudiantes/[id]` | `ADMIN`, `EMPRESA` | Detalle del practicante y registro de evaluación empresarial (`EMPRESARIAL`). |
| `/empresa/perfil` | `ADMIN`, `EMPRESA` | Perfil de cuenta empresarial y seguridad. |

---

## 5. Navegación Relacionada

- [Servicios, Estado y Tiempo Real](./02-servicios-estado-y-tiempo-real.md)
- [Componentes UI y Manual Operativo](./03-componentes-ui-y-manual-operativo.md)
- [Arquitectura del Sistema y Diagramas C4](../01-arquitectura/02-arquitectura-sistema-y-c4.md)
