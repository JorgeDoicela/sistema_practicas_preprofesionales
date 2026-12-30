#!/usr/bin/env bash
# =====================================================================
# EmiTesis - Respaldo de Base de Datos (Produccion AWS)
# =====================================================================
# Genera volcados comprimidos de PostgreSQL en Docker (emitesis-db-prod)
# y aplica rotacion automatica de respaldos mayores a 30 dias.
# Uso: ./backup-db.sh

set -euo pipefail

readonly BACKUP_DIR="${HOME}/emitesis/backups"
readonly ENV_PATH="${HOME}/emitesis/.env"
readonly CONTAINER_NAME="emitesis-db-prod"
readonly RETENTION_DAYS=30
readonly TIMESTAMP="$(date +"%Y-%m-%d_%H-%M-%S")"
readonly BACKUP_FILE="${BACKUP_DIR}/emitesis_db_${TIMESTAMP}.sql.gz"

log_info()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [INFO] $*"; }
log_warn()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [WARN] $*"; }
log_error() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [ERROR] $*" >&2; }
die()       { log_error "$*"; exit 1; }

command -v docker >/dev/null 2>&1 || die "Docker no esta instalado en el sistema."

mkdir -p "$BACKUP_DIR"

DB_USER="postgres"
DB_NAME="emitesis_db"

if [ -f "$ENV_PATH" ]; then
    set -a
    # shellcheck disable=SC1090
    source "$ENV_PATH"
    set +a
    DB_USER="${POSTGRES_USER:-$DB_USER}"
    DB_NAME="${POSTGRES_DB:-$DB_NAME}"
else
    log_warn "No se encontro ${ENV_PATH}. Usando credenciales por defecto."
fi

CONTAINER_STATUS="$(docker inspect -f '{{.State.Running}}' "$CONTAINER_NAME" 2>/dev/null || echo "false")"
if [ "$CONTAINER_STATUS" != "true" ]; then
    die "El contenedor '${CONTAINER_NAME}' no esta en ejecucion."
fi

log_info "Iniciando respaldo de '${DB_NAME}' desde '${CONTAINER_NAME}'..."
if ! docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" | gzip > "$BACKUP_FILE"; then
    rm -f "$BACKUP_FILE"
    die "Fallo pg_dump en '${CONTAINER_NAME}'."
fi

if [ ! -s "$BACKUP_FILE" ]; then
    rm -f "$BACKUP_FILE"
    die "El archivo de respaldo generado esta vacio."
fi

chmod 600 "$BACKUP_FILE"
log_info "Respaldo generado: ${BACKUP_FILE}"

find "$BACKUP_DIR" -name "emitesis_db_*.sql.gz" -type f -mtime +"$RETENTION_DAYS" -print -delete | while read -r removed; do
    log_info "Respaldo obsoleto eliminado: $(basename "$removed")"
done

log_info "Respaldo completado."
