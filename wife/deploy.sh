#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Requires image hongguo-core:latest built by the main stack first.
docker compose up -d
sleep 5
docker logs --tail 15 hongguo-core-wife || true
curl -s -o /dev/null -w "Wife instance HTTP %{http_code}\n" http://127.0.0.1:18081/ || true
