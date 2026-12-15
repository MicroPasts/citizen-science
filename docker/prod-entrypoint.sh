#!/bin/sh
set -e

php artisan storage:link --force || true
php artisan config:cache
php artisan route:cache
php artisan view:cache

exec "$@"
