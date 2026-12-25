#!/bin/sh
export HOME=/tmp/winehome
export WINEPREFIX=/tmp/winehome/.wine
export WINEARCH=win64
export WINEDEBUG=-all
export XDG_RUNTIME_DIR=/tmp/xdg
mkdir -p /tmp/xdg "$WINEPREFIX" /data/hgdata
chmod 700 /tmp/xdg
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
WINE_BIN=$(command -v wine || echo /usr/lib/wine/wine64)
echo "[start-wife] initializing wine prefix..."
"$WINE_BIN" wineboot --init || true
"$WINE_BIN" wineserver -w || true
echo "[start-wife] launching hongguo-tv-core on 8798..."
exec "$WINE_BIN" /app/hongguo-tv-core.exe -port 8798 -instance-id wife -data-dir "Z:\data\hgdata"
