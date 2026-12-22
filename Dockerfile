# API de Laravel para Vercel (servicio "api" de vercel.json).
FROM dunglas/frankenphp:1-php8.4-bookworm AS base
WORKDIR /app
RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && install-php-extensions intl opcache pdo_mysql zip
COPY docker-php.ini $PHP_INI_DIR/conf.d/zz-app.ini

FROM base AS build
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
ENV COMPOSER_ALLOW_SUPERUSER=1
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist --no-scripts --no-autoloader
COPY . .
RUN mkdir -p bootstrap/cache storage/logs storage/app/private storage/app/public \
        storage/framework/cache/data storage/framework/sessions storage/framework/views \
    && composer dump-autoload --no-dev --optimize

FROM base
COPY --from=build --chown=www-data:www-data /app /app
COPY Caddyfile /etc/frankenphp/Caddyfile
RUN setcap CAP_NET_BIND_SERVICE=+eip /usr/local/bin/frankenphp \
    && mkdir -p /config/caddy /data/caddy \
    && chown -R www-data:www-data /config/caddy /data/caddy

# Las credenciales (APP_KEY, DB_*, ...) se definen en Vercel, nunca aquí.
# TRUSTED_PROXIES: el contenedor solo recibe tráfico a través del proxy de Vercel.
ENV PORT=80 \
    APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    QUEUE_CONNECTION=sync \
    TRUSTED_PROXIES=*

USER www-data
CMD ["frankenphp", "run", "--config", "/etc/frankenphp/Caddyfile", "--adapter", "caddyfile"]
