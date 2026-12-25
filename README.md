# 红果短剧 NAS 网页版（飞牛 fnOS + Docker Wine + 移动端适配改造）

[English](README.en.md) | 简体中文

把 Windows 版 `hongguo-tv-core.exe` 放进飞牛 NAS 的 Docker 容器（Ubuntu + Wine）运行，对外通过 Nginx 暴露网页端，并注入定制移动端适配脚本与样式。手机浏览器直接访问 NAS IP（或 Tailscale IP）即可看剧，无需装 App、无需外接转接盒。

![手机端播放与进度条拖动实测](docs/screenshot-mobile-scrub.png)

## 架构与端口

- **core 容器**：`ubuntu` + `wine` 运行 `hongguo-tv-core.exe -port 8797 -data-dir Z:\data\hgdata`（仅监听容器/宿主机 `127.0.0.1`）。
- **web 容器**：`nginx:1.29-alpine` 监听 `18080`，反向代理到 `127.0.0.1:8797`。
  - 重写 `Host`、`Referer`、`Origin`、`Sec-Fetch-Site` 头，绕过核心程序的外来 Host 403 限制，并支持视频 `Range` 流式播放（原码 HEVC 解密由核心完成）。
  - 用 `sub_filter` 在 `</head>` 注入 `/__mobile.css` 和 `/__mobile.js`（`expires 2m`）。
- **双账号双实例**（`wife/` 目录）：复用主实例构建好的 `hongguo-core:latest` 镜像，核心跑在 `127.0.0.1:8798`（`-instance-id wife`），Nginx 监听 `18081`，与主账号播放进度、收藏、云同步完全隔离。

## 移动端定制功能（mobile/mobile.js + mobile/mobile.css）

1. 移动端顶栏（菜单抽屉、找剧、我的）、频道标签不溢出，账号页卡片改纵向全宽排列，去掉焦点白框。
2. **切集与连滑**：悬浮 `上一集` / `下一集` 按钮；播放页上下滑切当前剧下一集/上一集（拦截原应用上下滑切剧手势，600ms 防抖，450ms 误触点击屏蔽）。
3. **横屏全屏适配**（`orientation: landscape` 且高度 ≤ 540px）：隐藏多余顶栏、视频铺满屏幕、侧边抽屉改浮层、`☰` 菜单一键打开。
4. **点击播放/暂停 + 视觉反馈**：点视频画面切换播放/暂停，中央弹出 ▶ / ❚❚ 圆形图标反馈。
5. **隐藏控制栏首点只显示**：进度条自动隐藏后，第一次轻点只唤出进度条与功能按钮（不打断播放），显示状态下再点才切暂停/播放。
6. **进度条单点 + 拖动跳播**：全宽触控轨道（36px 高热区，`touch-action: none`），支持点哪跳哪、按住拖动（大圆点 + 实时时间气泡预览），松手精准跳转，不触发上下滑切集也不误暂停。

## 目录结构

```
├── Dockerfile                  # Wine 构建环境（已内置 hongguo-tv-core.exe）
├── hongguo-tv-core.exe         # 红果核心二进制（v0.2.198，22,894,592 字节）
├── docker-compose.yml          # 主实例编排（18080 / 8797）
├── start.sh                    # 主核心启动脚本
├── nginx.conf                  # 反代 + 移动端资源注入配置
├── deploy.sh                   # 一键部署/重建脚本
├── mobile/                     # 移动端注入脚本与样式
└── wife/                       # 第二账号实例（18081 / 8798，独立数据目录）
```

## 部署方法（飞牛 NAS / 任意 x86_64 Linux Docker）

要求：Docker 20.10+，Docker Compose v2（本机实测 Docker 28.5.2 / Compose v2.40.3，Ubuntu 26.04 基础镜像自带 Wine 10）。

```bash
git clone https://github.com/bob868335-rgb/hongguo-nas-mobile.git
cd hongguo-nas-mobile
bash deploy.sh
```

验证：
```bash
curl -I http://127.0.0.1:18080/
# 预期 HTTP/1.1 200 OK
docker logs --tail 20 hongguo-core
# 预期看到核心 listening on 127.0.0.1:8797 且无 wine 报错
```

如需 Basic Auth 密码保护（当前默认 `auth_basic off`）：
```bash
sudo apt-get install -y apache2-utils
htpasswd -cB data/.htpasswd admin
# 把 nginx.conf 里 auth_basic off; 改为 auth_basic "Hongguo"; 然后
docker compose restart web
```

### 启动第二账号实例（可选）

必须先完成主实例部署（生成 `hongguo-core:latest` 镜像），然后：
```bash
cd wife
bash deploy.sh
```

## 手机访问

- 家里局域网（同一 Wi-Fi）：`http://192.168.31.111:18080`（第二账号 `http://192.168.31.111:18081`）
- 外网/蜂窝网络：手机装 Tailscale 并登录同一账号，访问 NAS 的 Tailscale IP，例如 `http://100.82.52.44:18080`。手机端把网页“添加到主屏幕”可获得接近 App 的全屏体验。

## 隐私与安全说明

仓库不包含运行数据目录 `data/`（登录 Cookie、播放历史）、`.htpasswd` 密码文件或构建日志。克隆部署后会生成全新的干净运行环境，首次使用请在手机网页里自行登录红果账号。
