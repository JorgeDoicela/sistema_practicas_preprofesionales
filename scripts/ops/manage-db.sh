#!/usr/bin/env bash
# =====================================================================
# EmiTesis - Gestor de Base de Datos (Produccion AWS)
# =====================================================================
# Uso en VPS: cd ~/emitesis && ./manage-db.sh [comando]
# Comandos: deploy-migrate | migrate | seed | reset [--force] | repair | backup | help

set -euo pipefail

readonly COMPOSE_FILE="docker-compose.prod.yml"
readonly DB_CONTAINER="emitesis-db-prod"
readonly API_CONTAINER="emitesis-api-prod"

log_info()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [INFO] $*"; }
log_warn()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [WARN] $*"; }
log_error() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [ERROR] $*" >&2; }
die()       { log_error "$*"; exit 1; }

if [ -t 0 ] && [ -t 1 ]; then
    DOCKER_EXEC_OPTS="-it"
else
    DOCKER_EXEC_OPTS="-i"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "${SCRIPT_DIR}/${COMPOSE_FILE}" ]; then
    PROJECT_ROOT="$SCRIPT_DIR"
else
    PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
fi
cd "$PROJECT_ROOT"

[ -f "$COMPOSE_FILE" ] || die "No se encontro ${COMPOSE_FILE} en ${PROJECT_ROOT}."

if [ -f ".env" ]; then
    set -a
    # shellcheck disable=SC1091
    source ".env"
    set +a
fi

DB_USER="${POSTGRES_USER:-postgres}"
DB_NAME="${POSTGRES_DB:-emitesis_db}"

if docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD=(docker compose -f "$COMPOSE_FILE")
elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE_CMD=(docker-compose -f "$COMPOSE_FILE")
else
    die "No se encontro docker compose ni docker-compose."
fi

mostrar_ayuda() {
    cat <<'EOF'
Uso: ./manage-db.sh [comando]

Comandos disponibles (Produccion AWS):
  deploy-migrate   Levanta db, aplica migraciones (usado por CI/CD) y repara P3005 si aplica.
  migrate          Aplica migraciones pendientes de Prisma sin alterar datos y reinicia API.
  seed             Ejecuta el seeder de base de datos y reinicia API.
  reset [--force]  Purga la base de datos, recrea tablas, ejecuta seed y reinicia API.
  repair           Repara error Prisma P3005 (schema sin _prisma_migrations).
  backup           Genera un respaldo comprimido mediante backup-db.sh.
  help             Muestra esta ayuda.
EOF
}

verificar_db() {
    if ! docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
        die "PostgreSQL (${DB_CONTAINER}) no esta activo. Ejecuta: docker compose -f ${COMPOSE_FILE} up -d db"
    fi
}

esperar_db() {
    log_info "Asegurando que PostgreSQL (${DB_CONTAINER}) este activo..."
    "${COMPOSE_CMD[@]}" up -d db

    local ready=false
    for _ in $(seq 1 30); do
        if docker exec "$DB_CONTAINER" pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; then
            ready=true
            break
        fi
        sleep 2
    done
    [ "$ready" = true ] || die "PostgreSQL no respondio a tiempo."
}

api_esta_ejecutable() {
    docker inspect -f '{{.State.Running}}' "$API_CONTAINER" 2>/dev/null | grep -q '^true$' \
        && docker exec "$API_CONTAINER" true 2>/dev/null
}

api_prisma_cmd() {
    local cmd="$1"
    if api_esta_ejecutable; then
        docker exec "$DOCKER_EXEC_OPTS" "$API_CONTAINER" sh -c "$cmd"
        return
    fi
    log_warn "API no ejecutable; usando contenedor temporal..."
    "${COMPOSE_CMD[@]}" run --rm --no-deps -e SKIP_PRISMA_SEED=true api sh -c "$cmd"
}

reiniciar_api() {
    log_info "Reiniciando servicio API..."
    "${COMPOSE_CMD[@]}" up -d api
}

limpiar_schema_public() {
    log_warn "Eliminando schema public en ${DB_CONTAINER}..."
    docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -c \
        "DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO ${DB_USER}; GRANT ALL ON SCHEMA public TO public;"
}

COMMAND="${1:-help}"
FLAG="${2:-}"

case "$COMMAND" in
    deploy-migrate)
        esperar_db
        docker stop "$API_CONTAINER" >/dev/null 2>&1 || true

        log_info "Ejecutando prisma migrate deploy..."
        set +e
        DEPLOY_OUTPUT="$("${COMPOSE_CMD[@]}" run --rm --no-deps -e SKIP_PRISMA_SEED=true api npx prisma migrate deploy 2>&1)"
        DEPLOY_STATUS=$?
        set -e

        if [ "$DEPLOY_STATUS" -eq 0 ]; then
            log_info "Migraciones aplicadas correctamente."
            exit 0
        fi

        echo "$DEPLOY_OUTPUT"

        if echo "$DEPLOY_OUTPUT" | grep -q "P3005"; then
            log_warn "Detectado P3005 (schema sin historial de migraciones). Reparando..."
            limpiar_schema_public
            "${COMPOSE_CMD[@]}" run --rm --no-deps -e SKIP_PRISMA_SEED=true api npx prisma migrate deploy
            log_info "Ejecutando seed tras reparacion..."
            "${COMPOSE_CMD[@]}" run --rm --no-deps -e SKIP_PRISMA_SEED=true api npx prisma db seed
            log_info "Base de datos reparada y sembrada."
            exit 0
        fi

        die "migrate deploy fallo por un motivo distinto a P3005."
        ;;

    migrate)
        verificar_db
        log_info "Aplicando migraciones pendientes de Prisma..."
        api_prisma_cmd "npx prisma migrate deploy"
        reiniciar_api
        log_info "Migraciones aplicadas correctamente."
        ;;

    seed)
        verificar_db
        log_info "Ejecutando seed de base de datos..."
        api_prisma_cmd "npx prisma db seed"
        reiniciar_api
        log_info "Seed completado."
        ;;

    reset)
        verificar_db
        PROCEDER=false

        if [ "$FLAG" = "--force" ]; then
            PROCEDER=true
        else
            log_warn "Operacion destructiva: se eliminaran todos los datos de '${DB_NAME}'."
            read -r -p "Confirmar restablecimiento total? (s/N): " confirmacion
            if [[ "$confirmacion" =~ ^[sS]$ ]]; then
                PROCEDER=true
            fi
        fi

        if [ "$PROCEDER" = true ]; then
            log_warn "Deteniendo API..."
            docker stop "$API_CONTAINER" >/dev/null 2>&1 || true

            log_warn "Purgando base de datos y recreando tablas..."
            api_prisma_cmd "npx prisma migrate reset --force --skip-seed"

            log_info "Ejecutando seed..."
            api_prisma_cmd "npx prisma db seed"

            reiniciar_api
            log_info "Base de datos restablecida."
        else
            log_info "Operacion cancelada."
        fi
        ;;

    repair)
        verificar_db
        log_warn "Reparando base de datos con error P3005..."
        docker stop "$API_CONTAINER" >/dev/null 2>&1 || true

        if ! api_prisma_cmd "npx prisma migrate reset --force --skip-seed"; then
            log_warn "migrate reset no aplico; reconstruyendo schema public..."
            limpiar_schema_public
            api_prisma_cmd "npx prisma migrate deploy"
        fi

        api_prisma_cmd "npx prisma db seed"
        reiniciar_api
        log_info "Base de datos reparada."
        ;;

    backup)
        if [ -f "./backup-db.sh" ]; then
            ./backup-db.sh
        elif [ -f "${SCRIPT_DIR}/backup-db.sh" ]; then
            "${SCRIPT_DIR}/backup-db.sh"
        elif [ -f "${HOME}/emitesis/backup-db.sh" ]; then
            "${HOME}/emitesis/backup-db.sh"
        else
            die "No se encontro backup-db.sh."
        fi
        ;;

    help|*)
        mostrar_ayuda
        ;;
esac
