# Hongguo NAS Web Player (fnOS + Docker Wine + Mobile Adaptation)

English | [简体中文](README.md)

Run the Windows `hongguo-tv-core.exe` inside an Ubuntu + Wine Docker container on a fnOS NAS, expose the web UI through Nginx, and inject custom mobile CSS/JS. Watch dramas directly in a phone browser using the NAS IP (or Tailscale IP) — no Android app or external adapter box required.

![Mobile playback and touch scrubbing](docs/screenshot-mobile-scrub.png)

## Architecture & Ports

- **core container**: `ubuntu` + `wine` running `hongguo-tv-core.exe -port 8797 -data-dir Z:\data\hgdata` (binds to `127.0.0.1` only).
- **web container**: `nginx:1.29-alpine` listening on `18080`, reverse-proxying to `127.0.0.1:8797`.
  - Rewrites `Host`, `Referer`, `Origin`, and `Sec-Fetch-Site` headers to bypass the core's foreign-Host HTTP 403 restriction, and passes `Range` / `If-Range` headers for smooth video streaming (CENC/HEVC decryption is handled by the core).
  - Uses `sub_filter` to inject `/__mobile.css` and `/__mobile.js` before `</head>` (`expires 2m`).
- **Dual-account / dual instance** (`wife/` directory): reuses the `hongguo-core:latest` image built by the main stack. Runs a second core on `127.0.0.1:8798` (`-instance-id wife`) behind Nginx on `18081`, with completely isolated playback progress, favorites, and cloud sync.

## Mobile Features (mobile/mobile.js + mobile/mobile.css)

1. **Mobile shell UI**: compact top bar (drawer menu, find-drama, account), non-overflowing channel tabs, vertically stacked full-width account cards, and removal of desktop focus outlines.
2. **Episode switching & swipe gestures**: floating `上一集` / `下一集` (Previous / Next episode) buttons; vertical swipe up/down on the playback area switches to the next/previous episode of the *same* series (intercepts the stock vertical swipe that switches dramas, with 600 ms cooldown and 450 ms ghost-click suppression).
3. **Landscape adaptation** (`orientation: landscape` and height ≤ 540px): hides redundant headers, fills the screen with the video, turns the sidebar into an off-canvas drawer with a `☰` shortcut button.
4. **Tap to play/pause + feedback**: tapping the video area toggles playback and briefly shows a centered ▶ or ❚❚ circular icon.
5. **Reveal-first behavior when controls are hidden**: when the progress bar and controls auto-hide, the *first* tap on the video only brings back the controls **without interrupting playback**; tapping while controls are visible toggles play/pause.
6. **Tap-to-seek and drag-to-seek**: full-width touch track (36 px touch target, `touch-action: none`) supporting both tapping a position and press-and-drag scrubbing (enlarged thumb + live time preview bubble). Releasing seeks precisely without triggering episode swipes or accidental pause toggles.

## Directory Structure

```
├── Dockerfile                  # Wine build image (bundles hongguo-tv-core.exe)
├── hongguo-tv-core.exe         # Hongguo core binary (v0.2.198, 22,894,592 bytes)
├── docker-compose.yml          # Primary instance stack (18080 / 8797)
├── start.sh                    # Primary core launcher
├── nginx.conf                  # Reverse proxy + mobile asset injection config
├── deploy.sh                   # One-shot build/deploy script
├── mobile/                     # Injected mobile JS & CSS
└── wife/                       # Secondary account instance (18081 / 8798)
```

## Deployment (fnOS NAS or any x86_64 Linux with Docker)

Requirements: Docker 20.10+ and Docker Compose v2 (tested on Docker 28.5.2 / Compose v2.40.3, Ubuntu 26.04 base image with Wine 10).

```bash
git clone https://github.com/bob868335-rgb/hongguo-nas-mobile.git
cd hongguo-nas-mobile
bash deploy.sh
```

Verification:
```bash
curl -I http://127.0.0.1:18080/
# Expected: HTTP/1.1 200 OK
docker logs --tail 20 hongguo-core
# Expected: core listening on 127.0.0.1:8797 with no Wine errors
```

Optional HTTP Basic Auth (default config has `auth_basic off`):
```bash
sudo apt-get install -y apache2-utils
htpasswd -cB data/.htpasswd admin
# Change `auth_basic off;` to `auth_basic "Hongguo";` in nginx.conf, then:
docker compose restart web
```

### Start the secondary instance (optional)

The primary instance must be deployed first so the `hongguo-core:latest` image exists:
```bash
cd wife
bash deploy.sh
```

## Phone Access

- **LAN (same Wi-Fi)**: `http://192.168.31.111:18080` (secondary instance: `http://192.168.31.111:18081`)
- **Remote / cellular data**: install Tailscale on your phone, sign in to the same tailnet, and open the NAS Tailscale IP, e.g. `http://100.82.52.44:18080`. Use your browser's "Add to Home Screen" for a near-native fullscreen experience.

## Privacy & Security

The repository excludes runtime `data/` (login cookies, watch history), `.htpasswd` credentials, and build logs. A fresh deployment starts with a clean state — log in to your Hongguo account from the mobile web UI after deploying.
