# Operaciones — Produccion AWS (VPS Debian)

Scripts operativos para aprovisionar el servidor Debian, administrar la base de datos y automatizar respaldos en AWS VPS.

## Scripts disponibles

| Script | Responsabilidad | Quien lo ejecuta |
| --- | --- | --- |
| `setup-vps.sh` | Bootstrap inicial de un VPS Debian nuevo (Docker + Compose v2, grupo `docker`, UFW 22/80/443, carpetas de backups/certbot, cron diario de backup y emision opcional de SSL) | Manual por SSH, una sola vez por servidor |
| `manage-db.sh` | Administracion de PostgreSQL en Docker (`deploy-migrate`, `migrate`, `seed`, `reset`, `repair`, `backup`) | CD (`deploy-migrate`) y manual en `~/emitesis` |
| `backup-db.sh` | Respaldo comprimido (`pg_dump \| gzip`) con permisos `600` y rotacion a 30 dias | Cron diario (03:00 AM) o manual |

---

## Orden para levantar un VPS Debian nuevo desde cero

1. **Preparar el servidor** (copiar `setup-vps.sh` al VPS y ejecutar por SSH con el usuario `admin`):
   ```bash
   chmod +x setup-vps.sh
   ./setup-vps.sh --domain praxis-hub.net --email TU_EMAIL
   ```
   *(Si prefieres emitir el SSL despues, omite `--email` y corre el comando `docker run ... certbot` que imprime al final).*

2. **Crear el archivo de secretos en el VPS** (`~/emitesis/.env`):
   ```bash
   umask 077
   nano ~/emitesis/.env
   chmod 600 ~/emitesis/.env
   ```
   Usa `.env.example` de la raiz como plantilla. Variables obligatorias: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`.
   *(El workflow CD nunca sobrescribe este archivo; solo valida que este completo).*

3. **Configurar acceso SSH en GitHub Secrets** (solo 3 secretos):
   - `VPS_HOST`
   - `VPS_USERNAME` (ej. `admin`)
   - `VPS_SSH_KEY`

4. **Lanzar el primer despliegue:**
   - Ir a GitHub → **Actions** → **CD** → **Run workflow** (`deploy_all: true`).
   - En adelante, cada `push` a `main` que pase **CI** disparara **CD** automaticamente.
   - Todos los contenedores (`db`, `api`, `web`, `nginx`, `certbot`) arrancan con `restart: always`; `certbot` renueva cada 12h y `nginx` recarga cada 6h automaticamente.

---

## Operaciones manuales en el VPS (`~/emitesis`)

```bash
cd ~/emitesis
./manage-db.sh help
```

| Comando | Uso |
| --- | --- |
| `./manage-db.sh deploy-migrate` | Levanta `db`, aplica migraciones y repara `P3005` si aplica (usado por CD) |
| `./manage-db.sh migrate` | Aplica migraciones pendientes sin borrar datos y reinicia la API |
| `./manage-db.sh seed` | Ejecuta el seeder institucional y reinicia la API |
| `./manage-db.sh reset --force` | Purga la BD, recrea tablas y ejecuta el seeder (destructivo) |
| `./manage-db.sh repair` | Repara error Prisma `P3005` (schema sin `_prisma_migrations`) |
| `./manage-db.sh backup` | Genera un respaldo manual en `~/emitesis/backups/` |

## Diagnostico rapido

```bash
docker ps
docker logs emitesis-api-prod --tail 50
docker logs emitesis-proxy-prod --tail 50
docker logs emitesis-certbot-prod --tail 50
docker inspect emitesis-api-prod --format '{{.State.Health.Status}}'
```
