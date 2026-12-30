# Arquitectura NestJS y Componentes Transversales (`api-emitesis`)

Este documento detalla la configuración de arranque, las capas transversales de procesamiento HTTP, los servicios de infraestructura y las convenciones contractuales de la API REST de **Praxis Hub (ISTPET)**.

---

## 1. Configuración de Arranque (`main.ts`)

El punto de entrada [main.ts](../../api-emitesis/src/main.ts) configura el servidor Express subyacente con las siguientes directivas globales:

| Configuración | Valor / Comportamiento | Propósito |
| :--- | :--- | :--- |
| **Prefijo global** | `/api` | Todas las rutas de controladores se exponen bajo `/api/*`. |
| **Puerto y host** | `process.env.PORT ?? 5000`, bind `0.0.0.0` | Escucha en todas las interfaces de red del contenedor o host. |
| **Proxy inverso** | `trust proxy = 1` | Permite leer `X-Forwarded-For` y `X-Forwarded-Proto` enviados por Nginx. |
| **Logging** | Producción: `['error', 'warn']`; Desarrollo: `['error', 'warn', 'log']` | Reduce ruido de consola en producción. |
| **Límite de cuerpo HTTP** | `json({ limit: '10mb' })`, `urlencoded({ extended: true, limit: '10mb' })` | Control de tamaño para cargas JSON y formularios. |
| **Helmet** | CSP habilitada en producción, `crossOriginEmbedderPolicy: false`, `crossOriginResourcePolicy: 'cross-origin'` | Endurecimiento de cabeceras HTTP permitiendo recursos servidos a frontend separado. |
| **CORS** | Lista blanca desde `CORS_ORIGINS` (separada por comas) con `credentials: true` y cabecera `x-2fa-code`. Si `CORS_ORIGINS` está vacío: bloqueado en producción (`false`), abierto en desarrollo (`true`). | Control de origen cruzado. |
| **Swagger / OpenAPI** | Montado en `/api/docs` con `persistAuthorization: true` **únicamente cuando `NODE_ENV !== 'production'`**. | Evita exposición de documentación interactiva en producción. |
| **Shutdown Hooks** | `app.enableShutdownHooks()` | Cierre ordenado de conexiones Prisma y Express ante `SIGTERM`. |

---

## 2. Contrato Estándar de Respuestas y Errores

Todas las respuestas HTTP pasan por el interceptor global [TransformInterceptor](../../api-emitesis/src/common/interceptors/transform.interceptor.ts) y todas las excepciones son capturadas por [HttpExceptionFilter](../../api-emitesis/src/common/filters/http-exception.filter.ts).

### 2.1 Respuesta Exitosa (`TransformInterceptor`)

Si el controlador no retorna ya un objeto con las claves `success` y `data`, el interceptor envuelve el resultado en:

```json
{
  "success": true,
  "data": { "...": "..." },
  "timestamp": "2026-06-15T14:30:00.000Z"
}
```

### 2.2 Respuesta de Error (`HttpExceptionFilter`)

Cualquier `HttpException` o error no controlado se normaliza en:

```json
{
  "success": false,
  "statusCode": 400,
  "timestamp": "2026-06-15T14:30:00.000Z",
  "path": "/api/attendance/check-in",
  "method": "POST",
  "message": "Ya has registrado tu entrada el día de hoy",
  "error": "Bad Request"
}
```

Los errores con `status >= 500` se registran con `logger.error` (incluyendo stack trace) y los `4xx` con `logger.warn`, registrando `method`, `path`, `ip`, `userId` (o `ANONYMOUS`), `statusCode` y `errorMessage`.

---

## 3. Pipes, Guards y Utilidades Transversales (`common/`)

| Componente | Ubicación | Función |
| :--- | :--- | :--- |
| **`SanitizationPipe`** | [sanitization.pipe.ts](../../api-emitesis/src/common/security/sanitization.pipe.ts) | Pipe global ejecutado sobre `metadata.type === 'body'`. Recorre recursivamente objetos y arreglos eliminando bloques `<script>...</script>`, etiquetas HTML (`<[^>]*>?`) y espacios sobrantes como defensa contra XSS almacenado. |
| **`ValidationPipe`** | Configurado en [main.ts](../../api-emitesis/src/main.ts) | `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` con conversión implícita habilitada. Rechaza propiedades no declaradas en el DTO. |
| **`ThrottlerGuard`** | Registrado como `APP_GUARD` en [app.module.ts](../../api-emitesis/src/app.module.ts) | Rate limiting global por defecto: `100` peticiones por ventana de `60000 ms` (1 minuto). Endpoints sensibles sobrescriben el límite mediante `@Throttle(...)`. |
| **`JwtAuthGuard` / `RolesGuard` / `TwoFactorGuard`** | `api-emitesis/src/auth/strategies/` | Validación de Bearer JWT, control RBAC por decorador `@Roles(...)` y verificación de código TOTP vía cabecera `x-2fa-code` para operaciones críticas (ej. eliminación de usuarios). |
| **`StripControlChars`** | [strip-control-chars.decorator.ts](../../api-emitesis/src/common/decorators/strip-control-chars.decorator.ts) | Decorador de transformación para limpiar caracteres de control en entradas DTO. |
| **`ws-cors.util.ts`** | [ws-cors.util.ts](../../api-emitesis/src/common/security/ws-cors.util.ts) | Utilidad compartida para resolver orígenes CORS permitidos en gateways Socket.io. |
| **`validators.ts`** | [validators.ts](../../api-emitesis/src/common/utils/validators.ts) | Validadores de dominio reutilizables (como validación de identificadores ecuatorianos). |

---

## 4. Servicios de Infraestructura y Núcleo (`infrastructure/`, `core/`, `templates/`)

### 4.1 Almacenamiento Local Protegido (`StorageService`)
Implementado en [storage.service.ts](../../api-emitesis/src/infrastructure/storage/storage.service.ts):
- Almacena archivos en `process.cwd()/uploads` (volumen Docker `api_uploads_prod` en producción).
- Aplica `resolveSafePath(relativePath)` verificando que la ruta resuelta comience estrictamente con el directorio base para bloquear ataques de **Path Traversal**.
- Retorna URLs construidas con `PUBLIC_APP_URL` (`${publicBaseUrl}/uploads/<pathname>`).
- Operaciones expuestas: `upload`, `delete` (ignora `ENOENT`) y `listFiles` (escaneo recursivo).
- El acceso HTTP a `/uploads/*` está restringido en [main.ts](../../api-emitesis/src/main.ts) mediante verificación JWT y limitado a 7 subcarpetas: `documents`, `agreements`, `templates`, `photos`, `attendance`, `absences` y `certificates`.

### 4.2 Servicios de Núcleo (`CoreModule`)
- **`SignatureService`** ([signature.service.ts](../../api-emitesis/src/core/signature.service.ts)): Orquesta el sellado electrónico institucional sobre documentos en estado `APROBADO_TUTOR` con archivo cargado. Genera un hash SHA-256 truncado a 16 caracteres hexadecimales con prefijo `ISTPET-SIG-`, marca `isDigitallySigned = true`, transiciona el documento a `APROBADO_DEFINITIVO` y registra el evento en `SystemLog`.
- **`BridgeService`** ([bridge.service.ts](../../api-emitesis/src/core/bridge.service.ts)): Implementa actualmente una simulación (mock) de sincronización con el sistema académico **SIGAFI** (latencia simulada de 1,500 ms y retorno de estado de matrícula de prueba).

> [!NOTE]
> `BridgeService` y `SignatureService` están estructurados como fachadas desacopladas en `CoreModule` para facilitar su futura conexión con endpoints mTLS reales de SIGAFI y un proveedor criptográfico PKCS#12/HSM sin alterar los controladores existentes.

### 4.3 Plantillas Handlebars (`templates/`)
- [certificate.hbs](../../api-emitesis/src/templates/certificate.hbs): Plantilla HTML/CSS del certificado de culminación renderizado a PDF A4 horizontal por Puppeteer en `CertificationService`.
- [global-report.hbs](../../api-emitesis/src/templates/global-report.hbs): Plantilla HTML/CSS para generación de reportes institucionales en PDF en `ReportsService`.

---

## 5. Navegación Relacionada

- [API de Identidad y Seguridad](./02-api-identidad-y-seguridad.md)
- [API de Gestión Académica](./03-api-gestion-academica.md)
- [Autenticación, RBAC y Hardening](../04-seguridad-y-cumplimiento/01-autenticacion-rbac-y-hardening.md)
