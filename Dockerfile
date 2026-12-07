# Gota Cero · imagen para publicar en Render (o cualquier servidor con Docker)
# PHP 8.3 + Apache con la extensión pdo_mysql. La base de datos MySQL va aparte
# y se configura con DATABASE_URL o las variables GOTA_DB_* (ver docs/08_Publicar_en_Render.md).
FROM php:8.3-apache

RUN docker-php-ext-install pdo_mysql \
 && a2enmod headers expires deflate \
 && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
 && { echo 'upload_max_filesize=8M'; echo 'post_max_size=12M'; echo 'expose_php=Off'; echo 'date.timezone=America/Mexico_City'; echo 'opcache.enable=1'; echo 'opcache.validate_timestamps=0'; } > "$PHP_INI_DIR/conf.d/gotacero.ini"

COPY deploy/apache.conf /etc/apache2/conf-available/gotacero.conf
RUN a2enconf gotacero

COPY . /var/www/html/
COPY deploy/entrypoint.sh /usr/local/bin/gotacero-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/gotacero-entrypoint \
 && chmod +x /usr/local/bin/gotacero-entrypoint \
 && rm -rf /var/www/html/deploy /var/www/html/Dockerfile /var/www/html/render.yaml \
 && mkdir -p /var/www/html/api/uploads /var/www/html/api/backups \
 && chown -R www-data:www-data /var/www/html/api/uploads /var/www/html/api/backups

# Render indica el puerto en $PORT (10000 por omisión); el entrypoint ajusta Apache.
ENV PORT=10000
EXPOSE 10000

ENTRYPOINT ["gotacero-entrypoint"]
CMD ["apache2-foreground"]
