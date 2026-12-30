# Pruebas y Aseguramiento de Calidad

Este documento registra el estado real de las pruebas automatizadas, la configuración de Jest/Supertest y los controles de calidad ejecutados en el pipeline de Integración Continua ([ci.yml](../../.github/workflows/ci.yml)).

---

## 1. Configuración de Pruebas en Backend (`api-emitesis`)

El backend utiliza **Jest 30**, **ts-jest 29**, **@nestjs/testing 11** y **Supertest 7**.

- **Pruebas unitarias:** Configuradas en la clave `"jest"` de [api-emitesis/package.json](../../api-emitesis/package.json) (`rootDir: "src"`, `testRegex: ".*\\.spec\\.ts$"`, salida de cobertura en `../coverage`, entorno `node`).
- **Pruebas End-to-End (E2E):** Configuradas en [api-emitesis/test/jest-e2e.json](../../api-emitesis/test/jest-e2e.json).

### 1.1 Inventario Real de Suites Existentes

| Archivo de Prueba | Tipo | Alcance |
| :--- | :--- | :--- |
| [api-emitesis/src/app.controller.spec.ts](../../api-emitesis/src/app.controller.spec.ts) | Unitaria | Verificación básica del controlador raíz `AppController`. |
| [api-emitesis/src/attendance/attendance.service.spec.ts](../../api-emitesis/src/attendance/attendance.service.spec.ts) | Unitaria | Validación del cálculo geodésico `calculateDistance` (3 casos de distancia Haversine; no cubre flujos completos de check-in/check-out). |
| [api-emitesis/test/app.e2e-spec.ts](../../api-emitesis/test/app.e2e-spec.ts) | E2E (Supertest) | Prueba de integración HTTP del módulo raíz. |

> [!NOTE]
> El paquete frontend `web-emitesis` no cuenta actualmente con archivos de pruebas unitarias ni E2E automatizadas (`*.spec.ts` / `*.test.tsx`); su validación automatizada en CI consiste en auditoría de dependencias, ESLint y compilación estricta de producción con TypeScript y Next.js (`npm run build`).

---

## 2. Comandos de Ejecución Local

Desde `api-emitesis/`:

```bash
# Pruebas unitarias
npm run test

# Pruebas unitarias en modo watch
npm run test:watch

# Pruebas con reporte de cobertura (genera api-emitesis/coverage/)
npm run test:cov

# Pruebas End-to-End
npm run test:e2e

# Análisis estático (ESLint) y formato (Prettier)
npm run lint
npm run format
```

Desde `web-emitesis/`:

```bash
# Análisis estático Next.js / ESLint
npm run lint

# Verificación de compilación TypeScript + Next.js
npm run build
```

---

## 3. Controles de Calidad en CI (`ci.yml`)

El workflow [.github/workflows/ci.yml](../../.github/workflows/ci.yml) se ejecuta en cada `push` y `pull_request` hacia la rama `main`:

1. **Detección selectiva de cambios (`dorny/paths-filter@v3`):** Solo dispara el job `backend` si cambiaron archivos en `api-emitesis/**` o `package-lock.json`, y el job `frontend` si cambiaron archivos en `web-emitesis/**` o `package-lock.json`.
2. **Job `backend` (Ubuntu + Node 22 + servicio `postgres:15`):**
   - `npm install --legacy-peer-deps`
   - `npm audit --audit-level=high || true` (informativo, no bloqueante)
   - `npx prisma generate` (bloqueante)
   - `npx prisma migrate deploy` contra base temporal `emitesis_test` (bloqueante)
   - `npm run lint || true` (no bloqueante)
   - `npm run test:cov || true` (no bloqueante)
   - `npm run build` (bloqueante)
3. **Job `frontend` (Ubuntu + Node 22):**
   - `npm install --legacy-peer-deps`
   - `npm audit --audit-level=high || true` (no bloqueante)
   - `npm run lint || true` (no bloqueante)
   - `npm run build` (bloqueante)

> [!WARNING]
> En la configuración actual de `ci.yml`, los pasos `npm audit`, `npm run lint` y `npm run test:cov` tienen el sufijo `|| true`, por lo que únicamente los errores de migración Prisma y de compilación (`npm run build`) bloquean el pipeline y el despliegue posterior en `cd.yml`. Se recomienda retirar `|| true` en `lint` y `test:cov` una vez estabilizadas las suites de prueba.

---

## 4. Navegación Relacionada

- [Entorno Local y Estándares](./01-entorno-local-y-estandares.md)
- [Despliegue con Docker, Nginx y CI/CD](./03-despliegue-docker-nginx-y-cicd.md)
