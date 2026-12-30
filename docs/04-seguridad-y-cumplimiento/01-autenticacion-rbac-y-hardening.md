# Autenticación, RBAC y Hardening del Sistema

Este documento especifica los controles de autenticación, autorización basada en roles (RBAC), protección multifactor y endurecimiento (hardening) implementados en **Praxis Hub (ISTPET)**, verificados sobre `api-emitesis`, `web-emitesis` y `nginx.conf`.

---

## 1. Arquitectura de Autenticación (JWT + Refresh Token)

Implementada en [auth.service.ts](../../api-emitesis/src/auth/auth.service.ts) y [jwt.strategy.ts](../../api-emitesis/src/auth/strategies/jwt.strategy.ts).

### 1.1 Emisión y Ciclo de Vida de Tokens

- **Validación de secretos al arranque:** `AuthService` exige las variables de entorno `JWT_SECRET` y `JWT_REFRESH_SECRET` en su constructor; si falta alguna, el proceso aborta con error fatal.
- **Access Token:** Firmado con `JWT_SECRET`, vigencia de **`1h`**. Transportado mediante `Authorization: Bearer <token>` (y opcionalmente cookie `token` para `/uploads/*` y middleware Next.js).
- **Refresh Token:** Firmado con `JWT_REFRESH_SECRET`, vigencia de **`7d`**, almacenado en `User.refreshToken` **hasheado con `bcrypt` (factor `10`)**, validado mediante `bcrypt.compare` y revocado al invocar `POST /api/auth/logout`.
- **Payload JWT (`JwtPayload`):** Contiene `sub` (UUID de usuario), `email`, `role`, `fullName`, `careerId` y `companyId`.
- **Hashing de contraseñas:** `bcrypt` con factor de costo `10`.

### 1.2 Bloqueo por Fuerza Bruta (Account Lockout)

En cada intento fallido de contraseña durante `validateUser`:
1. Se incrementa `User.failedAttempts`.
2. Se consultan en `SystemSetting` los parámetros dinámicos `max_login_attempts` (por defecto `5`) y `lockout_duration_minutes` (por defecto `15`).
3. Al alcanzar `max_login_attempts`, se asigna `User.lockoutUntil = ahora + lockoutMinutes`. Durante esa ventana, el inicio de sesión responde `403 Forbidden`.
4. Un inicio de sesión exitoso reinicia `failedAttempts = 0` y `lockoutUntil = null`.

---

## 2. Autenticación de Dos Factores (2FA TOTP) y Operaciones Críticas

Implementada en [two-factor-auth.controller.ts](../../api-emitesis/src/auth/two-factor-auth.controller.ts) y [two-factor.guard.ts](../../api-emitesis/src/auth/strategies/two-factor.guard.ts) utilizando `otplib`.

### 2.1 Flujo de Inicio de Sesión con 2FA

```mermaid
sequenceDiagram
    participant C as Cliente
    participant AC as AuthController
    participant TFC as TwoFactorAuthController
    participant DB as PostgreSQL

    C->>AC: POST /api/auth/login (email, password)
    AC->>DB: Valida bcrypt y verifica isTwoFactorEnabled == true
    AC-->>C: 200 { mfaRequired: true, mfaToken (JWT 5m, purpose: '2fa-challenge') }
    C->>TFC: POST /api/auth/2fa/authenticate (mfaToken, code)
    TFC->>DB: Valida mfaToken y codigo TOTP contra twoFactorSecret
    TFC-->>C: 200 { access_token, refresh_token, user }
```

### 2.2 Protección de Operaciones Críticas (`TwoFactorGuard`)

El guard `TwoFactorGuard` protege operaciones de alto impacto (eliminación de usuarios en `DELETE /api/users/:id` y mutaciones críticas de documentos en `PATCH /api/documents/:id/{upload,review,coordinator-review,sign,dates,delete-file}`):
- Si el usuario autenticado **no** tiene 2FA activo (`isTwoFactorEnabled === false`), el guard permite el paso.
- Si tiene 2FA activo, exige el código TOTP vigente en la cabecera HTTP `x-2fa-code` (incluida explícitamente en `CORS allowedHeaders`) o en `body.twoFactorCode`. Si falta o es inválido, responde `401 Unauthorized`.

---

## 3. Autenticación Biométrica / Passkeys (WebAuthn)

Implementada en [webauthn.service.ts](../../api-emitesis/src/webauthn/webauthn.service.ts) mediante `@simplewebauthn/server` y `@simplewebauthn/browser`:

| Parámetro | Valor / Origen |
| :--- | :--- |
| **Relying Party Name (`rpName`)** | `ISTPET Prácticas` |
| **Relying Party ID (`rpID`)** | `WEBAUTHN_RP_ID` (por defecto `localhost`; producción `praxis-hub.net`) |
| **Origen esperado (`origin`)** | `WEBAUTHN_ORIGIN` (por defecto `http://localhost:3005`; producción `https://praxis-hub.net`) |
| **Algoritmos soportados** | `-7` (ES256) y `-257` (RS256) |
| **Attestation / User Verification** | `attestationType: 'none'`, `userVerification: 'preferred'`, `residentKey: 'preferred'` |
| **Almacenamiento** | `User.webauthnChallenge` (temporal, limpiado tras verificación) y `UserCredential` (`credentialId`, `publicKey` en Base64URL, `counter`) |

---

## 4. Control de Acceso Basado en Roles (RBAC) y Aislamiento de Datos

1. **Nivel de ruta (`RolesGuard`):** [roles.guard.ts](../../api-emitesis/src/auth/strategies/roles.guard.ts) lee los metadatos `@Roles(...)` del handler o controlador y verifica que `req.user.role` coincida con alguno de los roles permitidos.
2. **Nivel de pertenencia (Object-Level Authorization):** Los servicios verifican que el recurso solicitado pertenezca al actor autenticado:
   - `ESTUDIANTE`: solo puede consultar/modificar sus propias prácticas, asistencias, documentos y solicitudes ARCO.
   - `TUTOR`: solo puede revisar documentos, evaluar y gestionar fechas de prácticas donde `internship.tutorId === actor.id`.
   - `EMPRESA`: solo puede consultar estudiantes y emitir evaluaciones `EMPRESARIAL` donde `internship.companyId === actor.companyId`.
   - `COORDINADOR`: si tiene `careerId` asignado, sus consultas y revisiones quedan acotadas a su carrera.
3. **Middleware de borde en Next.js:** [middleware.ts](../../web-emitesis/src/middleware.ts) bloquea acceso a rutas privadas sin cookie `token` y redirige a `/login?callbackUrl=...`.

---

## 5. Controles de Hardening por Capa

| Capa | Control Implementado | Configuración Verificada |
| :--- | :--- | :--- |
| **TLS y Proxy (Nginx)** | TLS 1.2 / 1.3, cifrados AEAD modernos, redirección 301 HTTP -> HTTPS | `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`. |
| **Aplicación Frontend (Next.js)** | Cabeceras de seguridad en `middleware.ts` | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, `Permissions-Policy: camera=(self), microphone=(), geolocation=(self)`. |
| **Cabeceras Backend (Helmet)** | `helmet()` en `main.ts` | CSP activo en producción, `crossOriginResourcePolicy: 'cross-origin'`. |
| **Rate Limiting (`ThrottlerGuard`)** | Límite global + overrides críticos | Global: `100 req / 60s`. Login y 2FA authenticate: `5 req / 5 min`. Register company y forgot-password: `3 req / 10 min`. |
| **Validación y Anti-XSS** | `SanitizationPipe` + `ValidationPipe` | Eliminación recursiva de `<script>` y etiquetas HTML en `body`; `whitelist: true` y `forbidNonWhitelisted: true`. |
| **Protección de Archivos** | Middleware JWT en `/uploads` + `resolveSafePath` | Requiere JWT válido, restringe a 7 subdirectorios permitidos y bloquea secuencias de Path Traversal (`../`). |
| **reCAPTCHA v3** | Verificación contra `google.com/recaptcha/api/siteverify` | Umbral `score >= 0.5`; aplica bypass si `SKIP_RECAPTCHA=true`, si `!isProduction && token === 'dev_bypass'`, o si `RECAPTCHA_SECRET_KEY` no está definida. |

> [!WARNING]
> **Comportamiento actual de reCAPTCHA v3 en `AuthService.verifyRecaptcha`:** En la implementación vigente de [auth.service.ts](../../api-emitesis/src/auth/auth.service.ts), los fallos de verificación de Google, scores inferiores a `0.5` o errores de red registran una advertencia por consola pero retornan `true` (modo tolerante habilitado para entorno de sustentación). Antes de una operación institucional abierta a internet público, se recomienda cambiar esos retornos a `false` para aplicar bloqueo estricto cuando `SKIP_RECAPTCHA !== 'true'`.

---

## 6. Navegación Relacionada

- [Privacidad LOPDP y Auditoría](./02-privacidad-lopdp-y-auditoria.md)
- [API de Identidad y Seguridad](../03-backend-api/02-api-identidad-y-seguridad.md)
- [Despliegue con Docker, Nginx y CI/CD](../06-devops-operaciones-y-calidad/03-despliegue-docker-nginx-y-cicd.md)
