#!/bin/sh
# Sauvegarde quotidienne (base + fichiers). Cron : 0 3 * * * /opt/avs/scripts/backup.sh
set -e
cd "$(dirname "$0")/.."
D=backups/$(date +%F); mkdir -p "$D"
docker compose exec -T db pg_dump -U avs avs | gzip > "$D/db.sql.gz"
docker run --rm -v ai-video-studio_storage:/s -v "$PWD/$D":/b alpine tar czf /b/storage.tgz -C /s .
find backups -maxdepth 1 -type d -mtime +14 -exec rm -rf {} +
echo "Sauvegarde OK : $D"
