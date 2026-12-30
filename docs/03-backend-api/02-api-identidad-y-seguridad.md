# Especificación API — Identidad, Autenticación y Privacidad

Catálogo verificado de endpoints REST para los módulos `auth`, `two-factor-auth`, `webauthn`, `users` y `privacy`. Todas las rutas tienen el prefijo global `/api`.

---

## 1. Autenticación (`/api/auth`)

Controlador: [auth.controller.ts](../../api-emitesis/src/auth/auth.controller.ts).

| Método | Ruta | Auth / Roles | Rate Limit (`@Throttle`) | Cuerpo / Parámetros | Comportamiento y Respuesta |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Público | 5 req / 5 min (`300000 ms`) | `LoginDto` (`email`, `password`, `recaptchaToken` obligatorio) | Valida credenciales y bloqueo por intentos fallidos. Si 2FA está activo retorna objeto de desafío (`mfaRequired`, `mfaToken`); en caso contrario emite `access_token`, `refresh_token` (snake_case) y perfil de usuario. Código `200 OK`. |
| `POST` | `/api/auth/refresh` | Público | Global (100/min) | `RefreshTokenDto` (`userId`, `refreshToken`) | Verifica el refresh token (comparado con `bcrypt.compare` contra el hash en BD) y emite `{ accessToken, refreshToken, user }` (camelCase). Código `200 OK`. |
| `POST` | `/api/auth/logout` | `JwtAuthGuard` | Global (100/min) | — | Invalida el `refreshToken` del usuario autenticado en base de datos. Código `200 OK`. |
| `POST` | `/api/auth/register-company` | Público | 3 req / 10 min (`600000 ms`) | `RegisterCompanyDto` | Registra una nueva empresa (`Company`) y su cuenta inicial con rol `EMPRESA`. |
| `POST` | `/api/auth/forgot-password` | Público | 3 req / 10 min (`600000 ms`) | `ForgotPasswordDto` (`email`, `recaptchaToken` obligatorio) | Valida reCAPTCHA, genera `resetToken` con expiración y envía correo de recuperación. Código `200 OK`. |
| `POST` | `/api/auth/reset-password` | Público | Global (100/min) | `ResetPasswordDto` (`token`, `password`) | Valida vigencia del token y actualiza el hash BCrypt de la contraseña. Código `200 OK`. |

---

## 2. Autenticación de Dos Factores — 2FA TOTP (`/api/auth/2fa`)

Controlador: [two-factor-auth.controller.ts](../../api-emitesis/src/auth/two-factor-auth.controller.ts). Basado en `otplib` y generación de código QR.

| Método | Ruta | Auth / Roles | Rate Limit | Cuerpo | Comportamiento y Respuesta |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/2fa/generate` | `JwtAuthGuard` | Global | — | Genera secreto TOTP para el usuario autenticado y retorna `{ qrCodeDataURL }` en base64. |
| `POST` | `/api/auth/2fa/turn-on` | `JwtAuthGuard` | Global | `TwoFactorCodeDto` (`code`) | Verifica el código TOTP contra `twoFactorSecret` y activa `isTwoFactorEnabled = true`. |
| `POST` | `/api/auth/2fa/turn-off` | `JwtAuthGuard` | Global | `TwoFactorCodeDto` (`code`) | Verifica el código TOTP actual y desactiva 2FA en la cuenta. |
| `POST` | `/api/auth/2fa/authenticate` | Público (con `mfaToken`) | 5 req / 5 min (`300000 ms`) | `AuthenticateTwoFactorDto` (`mfaToken`, `code`) | Completa el inicio de sesión MFA validando el código TOTP y emitiendo los tokens JWT definitivos. |

---

## 3. Biometría / Passkeys — WebAuthn (`/api/webauthn`)

Controlador: [webauthn.controller.ts](../../api-emitesis/src/webauthn/webauthn.controller.ts). Implementado con `@simplewebauthn/server`. Protegido globalmente por `JwtAuthGuard` y `RolesGuard`.

| Método | Ruta | Roles Permitidos | Cuerpo | Propósito |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/webauthn/credential-status` | `ESTUDIANTE`, `ADMIN` | — | Consulta si el usuario autenticado ya posee una credencial biométrica registrada (`UserCredential`). |
| `GET` | `/api/webauthn/registration-options` | `ESTUDIANTE`, `ADMIN` | — | Paso 1 de registro: genera opciones y almacena `webauthnChallenge` en `User`. |
| `POST` | `/api/webauthn/verify-registration` | `ESTUDIANTE`, `ADMIN` | `RegistrationResponseJSON` | Paso 2 de registro: verifica la respuesta del autenticador y persiste la clave pública en `UserCredential`. |
| `GET` | `/api/webauthn/authentication-options` | `ESTUDIANTE`, `ADMIN` | — | Paso 1 de verificación biométrica: genera un nuevo challenge WebAuthn. |
| `POST` | `/api/webauthn/verify-authentication` | `ESTUDIANTE`, `ADMIN` | `AuthenticationResponseJSON` | Paso 2 de verificación biométrica: valida la firma y actualiza `counter`. |

---

## 4. Gestión de Usuarios (`/api/users`)

Controlador: [users.controller.ts](../../api-emitesis/src/users/users.controller.ts). Protegido por `JwtAuthGuard` y `RolesGuard`.

| Método | Ruta | Roles / Guards Extra | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/users/bulk-import` | `ADMIN` | `multipart/form-data` campo `file` (Excel) | Importación masiva de usuarios desde archivo Excel mediante `UsersBulkService`. |
| `POST` | `/api/users` | `ADMIN` | `CreateUserDto` | Crea una cuenta individual de usuario. |
| `GET` | `/api/users` | `ADMIN`, `COORDINADOR` | Query: `page=1`, `limit=10`, `role?`, `search?`, `isActive?` (`"true"`/`"false"`) | Lista paginada y filtrable de usuarios. |
| `GET` | `/api/users/me` | Todos los roles | — | Retorna el perfil del usuario autenticado. |
| `PATCH` | `/api/users/me` | Todos los roles | `UpdateMeDto` (`fullName?`, `password?`) | Permite al usuario actualizar únicamente su nombre completo y/o contraseña. |
| `GET` | `/api/users/:id` | `ADMIN`, `COORDINADOR` | Param: `id` | Consulta detalle de un usuario por UUID. |
| `PATCH` | `/api/users/:id` | `ADMIN` | Param: `id`, Body: `UpdateUserDto` | Actualiza datos, rol, carrera, empresa o estado activo de un usuario. |
| `DELETE` | `/api/users/:id` | `ADMIN` + **`TwoFactorGuard`** | Param: `id`, Header `x-2fa-code` (si 2FA activo) | Elimina un usuario tras verificación de seguridad adicional. |

---

## 5. Privacidad y Cumplimiento LOPDP (`/api/privacy`)

Controlador: [privacy.controller.ts](../../api-emitesis/src/privacy/privacy.controller.ts). Todos los endpoints requieren `JwtAuthGuard`.

| Método | Ruta | Roles | Cuerpo / Parámetros | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/privacy/consent` | Cualquier usuario autenticado | `PrivacyConsentDto` | Registra aceptación de términos LOPDP actualizando `User.lopdpAccepted` e insertando evidencia en `LopdpLog` (captura IP `x-forwarded-for` y `user-agent`). |
| `POST` | `/api/privacy/arco-request` | Cualquier usuario autenticado | `ArcoRequestDto` (`type`, `details?`) | Crea una solicitud de derechos ARCO (`ACCESO`, `RECTIFICACION`, `CANCELACION`, `OPOSICION`) en `DataRequest`. |
| `GET` | `/api/privacy/my-data` | Cualquier usuario autenticado | — | Retorna resumen estructurado de los datos personales almacenados del titular. |
| `GET` | `/api/privacy/my-requests` | Cualquier usuario autenticado | — | Lista el historial de solicitudes ARCO enviadas por el usuario. |
| `GET` | `/api/privacy/admin/requests` | `ADMIN`, `COORDINADOR` | — | Lista todas las solicitudes ARCO de la plataforma para gestión administrativa. |
| `GET` | `/api/privacy/admin/logs` | `ADMIN`, `COORDINADOR` | — | Consulta la bitácora completa de aceptaciones LOPDP (`LopdpLog`). |
| `PATCH` | `/api/privacy/admin/requests/:id/respond` | `ADMIN`, `COORDINADOR` | Param: `id`, Body: `RespondToArcoRequestDto` (`response`, `status`) | Emite respuesta oficial y actualiza el estado de una solicitud ARCO. |

---

## 6. Navegación Relacionada

- [Arquitectura NestJS y Transversales](./01-arquitectura-nestjs-y-transversales.md)
- [API de Gestión Académica](./03-api-gestion-academica.md)
- [Privacidad LOPDP y Auditoría](../04-seguridad-y-cumplimiento/02-privacidad-lopdp-y-auditoria.md)
