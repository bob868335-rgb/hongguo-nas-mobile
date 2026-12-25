#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p data
[ -f data/.htpasswd ] || touch data/.htpasswd
docker compose up -d --build
sleep 5
echo "--- core logs ---"
docker logs --tail 15 hongguo-core || true
echo "--- http check ---"
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:18080/ || true
