# Operación en VPS Debian, Respaldos y Mantenimiento

Este documento describe los procedimientos operativos en producción sobre el VPS Debian en AWS (`~/emitesis`), los scripts de infraestructura en [scripts/ops/](../../scripts/ops/README.md) y los mecanismos internos de salud y mantenimiento de `api-emitesis`.

---

## 1. Aprovisionamiento Inicial del VPS (`setup-vps.sh`)

Script: [scripts/ops/setup-vps.sh](../../scripts/ops/setup-vps.sh). Debe ejecutarse una sola vez por servidor nuevo usando un usuario con `sudo` (no `root`):

```bash
chmod +x setup-vps.sh
./setup-vps.sh --domain praxis-hub.net --email admin@praxis-hub.net
```

Operaciones automatizadas que ejecuta en orden:
1. Actualiza paquetes de Debian e instala `ca-certificates`, `curl`, `gnupg`, `ufw` y `cron`.
2. Instala Docker Engine y Docker Compose v2 desde el repositorio oficial de Docker para Debian y habilita los servicios `docker` y `cron`.
3. Añade el usuario de despliegue al grupo `docker`.
4. Configura el firewall **UFW** con política `default deny incoming`, permitiendo únicamente los puertos `22/tcp` (SSH), `80/tcp` (HTTP/ACME) y `443/tcp` (HTTPS), y eliminando explícitamente reglas previas para `3005`, `5000` y `5432`.
5. Crea los directorios `~/emitesis/backups`, `~/emitesis/certbot/conf` y `~/emitesis/certbot/www` e instala una tarea `cron` diaria a las `03:00 AM`:
   ```cron
   0 3 * * * /home/<usuario>/emitesis/backup-db.sh >> /home/<usuario>/emitesis/backups/backup_cron.log 2>&1
   ```
6. Si se proporcionó `--email`, emite el certificado inicial Let's Encrypt en modo `--standalone` para `<domain>` y `www.<domain>`.

---

## 2. Administración de Base de Datos (`manage-db.sh`)

Script: [scripts/ops/manage-db.sh](../../scripts/ops/manage-db.sh) (desplegado automáticamente en `~/emitesis/manage-db.sh` por CD).

| Subcomando | Comportamiento | Nivel de Riesgo |
| :--- | :--- | :--- |
| `./manage-db.sh deploy-migrate` | Levanta `db`, espera `pg_isready`, detiene temporalmente `api` y ejecuta `npx prisma migrate deploy`. Si detecta el error `P3005` (schema sin historial `_prisma_migrations`), limpia `schema public`, aplica migraciones y ejecuta seed. | Medio (usado por CD) |
| `./manage-db.sh migrate` | Aplica migraciones pendientes sin borrar datos y reinicia `api`. | Bajo |
| `./manage-db.sh seed` | Ejecuta `npx prisma db seed` (purga y re-siembra datos institucionales) y reinicia `api`. | **Alto (Destructivo)** |
| `./manage-db.sh reset --force` | Purga el esquema `public`, recrea tablas mediante migraciones, ejecuta seed y reinicia `api`. | **Alto (Destructivo)** |
| `./manage-db.sh repair` | Procedimiento manual para resolver inconsistencias `P3005`. | **Alto** |
| `./manage-db.sh backup` | Invoca `backup-db.sh` para generar un volcado comprimido inmediato. | Ninguno |

---

## 3. Respaldos Automatizados (`backup-db.sh`) y Restauración

Script: [scripts/ops/backup-db.sh](../../scripts/ops/backup-db.sh):
- Carga credenciales desde `~/emitesis/.env`.
- Verifica que el contenedor `emitesis-db-prod` esté activo.
- Ejecuta `docker exec emitesis-db-prod pg_dump -U <user> -d <db> | gzip > ~/emitesis/backups/emitesis_db_YYYY-MM-DD_HH-MM-SS.sql.gz`.
- Valida que el archivo no esté vacío y fija permisos estrictos `chmod 600`.
- Aplica rotación automática eliminando archivos `emitesis_db_*.sql.gz` con antigüedad superior a **30 días** (`RETENTION_DAYS=30`).

### 3.1 Procedimiento de Restauración Manual en VPS

```bash
cd ~/emitesis
source .env
docker compose -f docker-compose.prod.yml stop api
gunzip -c ~/emitesis/backups/emitesis_db_YYYY-MM-DD_HH-MM-SS.sql.gz \
  | docker exec -i emitesis-db-prod psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
docker compose -f docker-compose.prod.yml start api
```

---

## 4. Monitoreo de Salud y Mantenimiento en Caliente (API)

### 4.1 Endpoint de Salud (`GET /api/health`)
Implementado en [health.service.ts](../../api-emitesis/src/health/health.service.ts):
- Ejecuta `SELECT 1` en PostgreSQL midiendo `latencyMs`. Si falla, cambia `status` global a `'error'`.
- Reporta disponibilidad del servicio de IA (`ai.isAvailable`), almacenamiento local (`storage`), estado SMTP (`smtp`, actualmente devuelto fijo en `'ok'` sin prueba activa de conexión al servidor SMTP), `process.uptime()` y `process.memoryUsage()`.
- Consumido cada 15 segundos por el `healthcheck` de Docker Compose.

### 4.2 Mantenimiento Administrativo (`POST /api/maintenance/*`)
Implementado en [maintenance.service.ts](../../api-emitesis/src/maintenance/maintenance.service.ts) (exclusivo para `ADMIN` desde `/admin/salud`):

1. **Limpieza de archivos huérfanos (`POST /api/maintenance/cleanup-orphaned-files`):**
   - Consulta todas las rutas referenciadas en las 8 tablas con archivos (`Document`, `DocumentVersion`, `Agreement`, `Attendance` entrada/salida, `ActivityPhoto`, `MonitoringVisit`, `DocumentTemplate`, `Absence`).
   - Escanea recursivamente `uploads/{documents,agreements,templates,photos,attendance,absences}` (excluyendo `.gitkeep` y `certificates`/`backups`) y elimina cualquier archivo sin referencia en base de datos, devolviendo `deletedCount`, `reclaimedBytes` y `reclaimedMb`.
2. **Respaldo manual desde API (`POST /api/maintenance/backup-db`):**
   - Invoca `pg_dump` vía `child_process.spawn` sobre `DATABASE_URL`, comprime el flujo con `zlib.createGzip()` y guarda el archivo en `uploads/backups/backup_emitesis_<timestamp>.sql.gz` (directorio **no expuesto** por los estáticos de `/uploads/` en `main.ts`).

---

## 5. Comandos de Diagnóstico Rápido en VPS

```bash
docker ps
docker inspect emitesis-api-prod --format '{{.State.Health.Status}}'
docker logs emitesis-api-prod --tail 50
docker logs emitesis-web-prod --tail 50
docker logs emitesis-proxy-prod --tail 50
docker logs emitesis-certbot-prod --tail 50
```

---

## 6. Navegación Relacionada

- [Despliegue con Docker, Nginx y CI/CD](./03-despliegue-docker-nginx-y-cicd.md)
- [Migraciones y Estrategia de Seeding](../02-base-de-datos/03-migraciones-y-seeding.md)
- [API de Comunicación, IA y Sistema](../03-backend-api/05-api-comunicacion-ia-y-sistema.md)
