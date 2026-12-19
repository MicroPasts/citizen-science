#!/bin/sh
set -eu

while true; do
    marker=/var/www/html/storage/app/.sandbox-last-reset
    if [ ! -r "$marker" ]; then
        echo "Sandbox reset marker missing; resetting sandbox." >&2
        php artisan sandbox:prepare --reset --no-interaction
    else
        last_reset=$(cat "$marker")
        if [ "$last_reset" != "$(date -u +%F)" ]; then
            php artisan sandbox:prepare --reset --no-interaction
        fi
    fi
    seconds=$((86400 - $(date -u +%s) % 86400))
    sleep "$seconds"
done
