#!/bin/sh
export HOME=/tmp/winehome
export WINEPREFIX=/tmp/winehome/.wine
export WINEARCH=win64
export WINEDEBUG=-all
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy

WINE_BIN=$(command -v wine || echo /usr/lib/wine/wine64)
mkdir -p "$WINEPREFIX" /data/hgdata
echo "[start] initializing wine prefix..."
"$WINE_BIN" wineboot --init
"$WINE_BIN" wineserver -w
echo "[start] launching hongguo-tv-core..."
exec "$WINE_BIN" /app/hongguo-tv-core.exe -port 8797 -data-dir "Z:\data\hgdata"
