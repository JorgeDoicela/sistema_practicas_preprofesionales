# Despliegue con Docker, Nginx y Pipelines CI/CD

Este documento especifica la construcción de imágenes Docker multi-etapa, la orquestación de producción con `docker-compose.prod.yml`, la configuración TLS en Nginx y el flujo de despliegue continuo hacia el VPS Debian en AWS mediante GitHub Actions.

---

## 1. Construcción de Imágenes Docker

### 1.1 Backend (`api-emitesis/Dockerfile`)
Verificado en [api-emitesis/Dockerfile](../../api-emitesis/Dockerfile):
- **Etapa `builder` (`node:22-alpine`):** Instala `openssl` y `wget`, omite descarga de Chromium embebido (`PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true`), ejecuta `npm install --legacy-peer-deps`, `npx prisma generate` y `npm run build`.
- **Etapa runtime (`node:22-alpine`):** Instala paquetes de sistema necesarios para Prisma, respaldos y PDF (`openssl`, `wget`, `postgresql-client`, `chromium`, `nss`, `freetype`, `harfbuzz`, `ca-certificates`, `ttf-freefont`), define `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser`, copia `node_modules`, `dist` y `prisma`, expone el puerto `5000` y configura `ENTRYPOINT ["docker-entrypoint.sh"]` con `CMD ["node", "dist/main.js"]`.

### 1.2 Frontend (`web-emitesis/Dockerfile`)
Verificado en [web-emitesis/Dockerfile](../../web-emitesis/Dockerfile):
- **Etapa `builder` (`node:22-alpine`):** Instala dependencias (`--legacy-peer-deps`), recibe el argumento de compilación `ARG NEXT_PUBLIC_API_URL=/api`, configura `NODE_OPTIONS="--max-old-space-size=1024"` y `NEXT_TELEMETRY_DISABLED=1`, y ejecuta `npm run build`.
- **Etapa runtime (`node:22-alpine`):** Copia `package*.json`, `node_modules`, `.next`, `public` y `next.config.ts`, expone el puerto `3005` y arranca con `npx next start --hostname 0.0.0.0 -p ${PORT:-3005}`.

---

## 2. Orquestación de Producción (`docker-compose.prod.yml`)

Verificado en [docker-compose.prod.yml](../../docker-compose.prod.yml), desplegado en `~/emitesis` del VPS Debian:

| Servicio | Contenedor | Imagen | Puertos Host | Volúmenes / Healthcheck |
| :--- | :--- | :--- | :--- | :--- |
| **`db`** | `emitesis-db-prod` | `postgres:15-alpine` | Ninguno (interno `5432`) | Volumen `postgres_data_prod`; healthcheck `pg_isready` cada `10s`. |
| **`api`** | `emitesis-api-prod` | `ghcr.io/<repo>-api:latest` | Ninguno (interno `5000`) | Volumen `api_uploads_prod:/app/uploads`; depende de `db` healthy; healthcheck HTTP a `/api/health` cada `15s` (`start_period: 180s`). |
| **`web`** | `emitesis-web-prod` | `ghcr.io/<repo>-web:latest` | Ninguno (interno `3005`) | Depende de `api` healthy. |
| **`nginx`** | `emitesis-proxy-prod` | `nginx:1.25-alpine` | `80:80`, `443:443` | Monta `./nginx.conf`, `./certbot/conf` y `./certbot/www` en solo lectura. Bucle de recarga `nginx -s reload` cada `6h`. |
| **`certbot`** | `emitesis-certbot-prod` | `certbot/certbot:latest` | Ninguno | Monta `./certbot/conf` y `./certbot/www`. Ejecuta `certbot renew --webroot` cada `12h`. |

Todos los servicios operan en la red puente `emitesis-network-prod` con política `restart: always`.

---

## 3. Configuración de Proxy Inverso y TLS (`nginx.conf`)

Verificado en [nginx.conf](../../nginx.conf) para `praxis-hub.net` y `www.praxis-hub.net`:

- **Puerto `80` (HTTP):** Sirve `/.well-known/acme-challenge/` desde `/var/www/certbot` para validación ACME de Let's Encrypt y redirige todo el resto del tráfico con `301` hacia `https://$host$request_uri`.
- **Puerto `443` (HTTPS / HTTP2):**
  - Certificados gestionados por Certbot en `/etc/letsencrypt/live/praxis-hub.net/{fullchain.pem,privkey.pem}`.
  - Protocolos `TLSv1.2` y `TLSv1.3` con suites AEAD (`ECDHE-*-GCM-SHA256/384`, `CHACHA20-POLY1305`), `ssl_session_tickets off`, `client_max_body_size 50M` y compresión `gzip` nivel `6`.
  - Cabeceras de seguridad: `Strict-Transport-Security`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`.
- **Enrutamiento `location`:**
  - `/api/` -> `http://api:5000` (HTTP/1.1 + Upgrade)
  - `/uploads/` -> `http://api:5000` (protegido por middleware JWT en NestJS)
  - `/socket.io/` -> `http://api:5000` (`Upgrade` / `Connection "upgrade"` para Socket.io)
  - `/` -> `http://web:3005` (Next.js)

---

## 4. Pipeline de Despliegue Continuo (`.github/workflows/cd.yml`)

```mermaid
flowchart LR
    PUSH["Push a main"] --> CI["Workflow CI\n(paths-filter: api / web)"]
    CI -->|"Conclusion: success"| SCOPE["CD: Detect deployment scope\n(api, web, infra)"]
    MANUAL["workflow_dispatch\n(deploy_all)"] --> SCOPE
    SCOPE -->|"api=true"| BAPI["Build & Push GHCR\nghcr.io/<repo>-api:latest + sha"]
    SCOPE -->|"web=true"| BWEB["Build & Push GHCR\nghcr.io/<repo>-web:latest + sha"]
    SCOPE & BAPI & BWEB --> SCP["SCP a ~/emitesis\n(compose, nginx.conf, .env.example, scripts/ops)"]
    SCP --> SSH["SSH Deploy en VPS\n1. Valida ~/emitesis/.env\n2. Pull selectivo GHCR\n3. ./manage-db.sh deploy-migrate\n4. docker compose up -d\n5. docker image prune -f"]
```

### 3.1 Secretos Requeridos en GitHub Actions

El workflow [cd.yml](../../.github/workflows/cd.yml) requiere únicamente **3 secretos de repositorio** (el token `GITHUB_TOKEN` para GHCR se aprovisiona automáticamente):

| Secreto | Uso |
| :--- | :--- |
| `VPS_HOST` | Dirección IP o dominio del VPS Debian. |
| `VPS_USERNAME` | Usuario SSH con pertenencia al grupo `docker` (ej. `admin`). |
| `VPS_SSH_KEY` | Clave privada SSH para autenticación no interactiva. |

### 3.2 Controles de Seguridad del Script Remoto CD

Antes de reiniciar contenedores, el paso SSH en `cd.yml` ejecuta validaciones *fail-fast*:
1. Verifica que `~/emitesis/.env` exista (el pipeline **nunca sobrescribe** secretos) y aplica `chmod 600 .env`.
2. Actualiza `GITHUB_REPOSITORY` en minúsculas para resolución de imágenes en GHCR.
3. Valida que `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` y `JWT_REFRESH_SECRET` estén definidos y que las credenciales `POSTGRES_*` coincidan exactamente con las embebidas en `DATABASE_URL`.
4. Normaliza saltos de línea CRLF (`sed -i 's/\r$//'`) y permisos (`chmod 750`) de `backup-db.sh` y `manage-db.sh`.
5. Si `api` o `web` cambiaron, ejecuta `./manage-db.sh deploy-migrate` antes de levantar los nuevos contenedores.
6. En caso de fallo al iniciar contenedores, imprime `docker ps -a` y las últimas 100 líneas de logs de `db`, `api`, `web` y `nginx` antes de abortar.

---

## 4. Navegación Relacionada

- [Operación en VPS y Mantenimiento](./04-operacion-vps-y-mantenimiento.md)
- [Arquitectura del Sistema y Diagramas C4](../01-arquitectura/02-arquitectura-sistema-y-c4.md)
- [Pruebas y Aseguramiento de Calidad](./02-pruebas-y-calidad.md)
