#!/usr/bin/env bash
# =====================================================================
# EmiTesis - Bootstrap de VPS Debian (Produccion AWS)
# =====================================================================
# Uso por SSH en un servidor Debian nuevo (con usuario que tenga sudo):
#   ./setup-vps.sh
#   ./setup-vps.sh --domain praxis-hub.net --email admin@praxis-hub.net
#
# Pasos que ejecuta:
#   1. Actualiza Debian e instala utilidades base (curl, gnupg, ufw, cron).
#   2. Instala Docker Engine + Docker Compose v2 y habilita arranque automatico.
#   3. Agrega el usuario actual al grupo docker (sin sudo para futuros despliegues CD).
#   4. Configura firewall UFW (solo puertos 22, 80, 443).
#   5. Crea ~/emitesis/{backups,certbot/conf,certbot/www} y programa backup diario (03:00).
#   6. (Opcional, si se pasa --email) Emite el certificado inicial Let's Encrypt en contenedor.

set -euo pipefail

readonly APP_DIR="${HOME}/emitesis"
readonly BACKUP_DIR="${APP_DIR}/backups"
readonly CERTBOT_CONF="${APP_DIR}/certbot/conf"
readonly CERTBOT_WWW="${APP_DIR}/certbot/www"

DOMAIN="praxis-hub.net"
SSL_EMAIL=""

while [ $# -gt 0 ]; do
    case "$1" in
        --domain) DOMAIN="$2"; shift 2 ;;
        --email)  SSL_EMAIL="$2"; shift 2 ;;
        *) echo "Argumento desconocido: $1" >&2; exit 1 ;;
    esac
done

log_info()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [INFO] $*"; }
log_warn()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [WARN] $*"; }
log_error() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [ERROR] $*" >&2; }
die()       { log_error "$*"; exit 1; }

if [ "$(id -u)" -eq 0 ]; then
    die "Ejecuta este script con el usuario de despliegue (ej. admin) con sudo, no como root."
fi

log_info "1/5 Actualizando paquetes de Debian..."
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
sudo apt-get install -y ca-certificates curl gnupg ufw cron

log_info "2/5 Instalando Docker Engine y Docker Compose v2 (Debian)..."
if ! command -v docker >/dev/null 2>&1; then
    sudo install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/debian/gpg | sudo gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg
    sudo chmod a+r /etc/apt/keyrings/docker.gpg

    echo \
        "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/debian \
        $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" \
        | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null

    sudo apt-get update -y
    sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
else
    log_info "Docker ya instalado."
    if ! sudo docker compose version >/dev/null 2>&1; then
        sudo apt-get install -y docker-compose-plugin
    fi
fi

sudo systemctl enable --now docker
sudo systemctl enable --now cron

log_info "3/5 Configurando permisos de usuario '${USER}' en grupo docker..."
if ! id -nG "$USER" | grep -qw docker; then
    sudo usermod -aG docker "$USER"
    log_info "Usuario '${USER}' agregado al grupo docker (activo automaticamente en la proxima sesion SSH)."
fi

log_info "4/5 Configurando firewall UFW (puertos 22, 80, 443)..."
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment "SSH"
sudo ufw allow 80/tcp comment "HTTP / ACME Let's Encrypt"
sudo ufw allow 443/tcp comment "HTTPS Nginx"
sudo ufw delete allow 3005/tcp >/dev/null 2>&1 || true
sudo ufw delete allow 5000/tcp >/dev/null 2>&1 || true
sudo ufw delete allow 5432/tcp >/dev/null 2>&1 || true
sudo ufw --force enable

log_info "5/5 Creando directorios y programando backup diario (03:00 AM)..."
mkdir -p "$BACKUP_DIR" "$CERTBOT_CONF" "$CERTBOT_WWW"

CRON_JOB="0 3 * * * ${APP_DIR}/backup-db.sh >> ${BACKUP_DIR}/backup_cron.log 2>&1"
(crontab -l 2>/dev/null | grep -v "backup-db.sh" || true; echo "$CRON_JOB") | crontab -

if [ -n "$SSL_EMAIL" ]; then
    log_info "Emitiendo certificado inicial Let's Encrypt para ${DOMAIN} y www.${DOMAIN}..."
    sudo docker run --rm -p 80:80 \
        -v "${CERTBOT_CONF}:/etc/letsencrypt" \
        certbot/certbot certonly --standalone \
        -d "$DOMAIN" -d "www.${DOMAIN}" \
        --agree-tos -m "$SSL_EMAIL" --non-interactive
fi

log_info "Bootstrap Debian completado."
cat <<EOF

Orden de pasos restantes para dejar produccion activa:
  1. Si no pasaste --email, emite el certificado inicial:
     sudo docker run --rm -p 80:80 \\
       -v "${CERTBOT_CONF}:/etc/letsencrypt" \\
       certbot/certbot certonly --standalone \\
       -d ${DOMAIN} -d www.${DOMAIN} \\
       --agree-tos -m TU_EMAIL --non-interactive
  2. Crea ${APP_DIR}/.env con tus secretos reales (usa .env.example como plantilla) y protegelo:
     chmod 600 ${APP_DIR}/.env
  3. Verifica en GitHub Secrets los 3 datos de acceso SSH:
     VPS_HOST, VPS_USERNAME, VPS_SSH_KEY
  4. Ejecuta Actions -> CD -> Run workflow (deploy_all=true).
EOF
