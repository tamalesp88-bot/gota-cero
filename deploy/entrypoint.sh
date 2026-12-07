#!/bin/sh
# Gota Cero · arranque del contenedor
set -e
cd /var/www/html

# 1) Apache escucha en el puerto que indique Render ($PORT)
PORT="${PORT:-10000}"
sed -ri "s/^Listen [0-9]+/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

# 2) Disco persistente opcional (planes de pago de Render): si GOTA_DATA_DIR existe,
#    las fotos y los respaldos se guardan ahí y no se pierden al volver a publicar.
DATA_DIR="${GOTA_DATA_DIR:-$AQUA_DATA_DIR}"
if [ -n "$DATA_DIR" ]; then
  for d in uploads backups; do
    mkdir -p "$DATA_DIR/$d"
    cp -f "api/$d/.htaccess" "$DATA_DIR/$d/.htaccess"
    rm -rf "api/$d"
    ln -s "$DATA_DIR/$d" "api/$d"
    chown -R www-data:www-data "$DATA_DIR/$d"
  done
  echo "Gota Cero: fotos y respaldos en $DATA_DIR"
fi

# 3) Instala o actualiza la base de datos (es seguro repetirlo en cada arranque)
if [ -n "$DATABASE_URL" ] || [ -n "$GOTA_DB_HOST" ] || [ -n "$AQUA_DB_HOST" ]; then
  php api/install.php || echo "Gota Cero: no se pudo preparar la base de datos; revisa DATABASE_URL / GOTA_DB_*."
else
  echo "Gota Cero: falta DATABASE_URL; no habrá base de datos y no se podrá iniciar sesión."
fi

exec "$@"
