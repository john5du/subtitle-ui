# Configuration

All runtime settings can be supplied via environment variables. Several integrations (Scan, SubHD, ASSRT, Sonarr, Jellyfin, MCP) can also be updated at runtime through the **Settings** UI or `/api/config/*` endpoints without restarting; database values override environment variables once saved.

See also [`scripts/.env.example`](../scripts/.env.example) and [`AGENTS.md`](../AGENTS.md).

## Core

| Variable | Default | Description |
|----------|---------|-------------|
| `SERVER_ADDR` | `:9307` | HTTP listen address for API, MCP, and static UI. |
| `MOVIE_MEDIA_ROOT` | `./media/movies` | Root directory for movie library (must be writable). |
| `TV_MEDIA_ROOT` | `./media/tv` | Root directory for TV library (must be writable). |
| `MEDIA_ROOT` | — | **Deprecated.** When set, fills whichever of `MOVIE_MEDIA_ROOT` / `TV_MEDIA_ROOT` is unset. `APP_ENV=production` refuses to start if this is the only media root (both split roots unset). Prefer split roots. |
| `DATABASE_URL` | *(required)* | PostgreSQL DSN (e.g. `postgres://subtitle:subtitle@localhost:5432/subtitle_ui?sslmode=disable`). |
| `UI_DIST` | `./frontend/out` | Path to built frontend static export (`cd frontend && bun run build`, Vite output). |
| `CORS_ALLOWED_ORIGINS` | — | Comma-separated allowed origins for mutating cross-origin API requests. |
| `ADMIN_TOKEN` | `change-me` | Bearer token for `/api/*` and `/mcp` (except public routes in [`docs/api.md`](./api.md)). The insecure default is rejected unless you set a strong secret, or (non-production only) `ALLOW_INSECURE_DEFAULT_ADMIN_TOKEN=true` (`./scripts/dev-up.sh` sets this opt-in when unset). The UI stores the token in `localStorage`. |
| `MCP_ENABLED` | `false` | Set `true` to enable Streamable MCP at `/mcp` on startup (also toggleable via Settings / `PUT /api/config/mcp`). |
| `MCP_CONFIRM_SECRET` | — | HMAC secret for MCP `confirmToken`s. Empty uses `STREAM_TICKET_SECRET`. In development, if that is also empty, falls back to `ADMIN_TOKEN`. Production does not fall back to `ADMIN_TOKEN`. |
| `SCAN_AUTO_ENABLED` | `true` | Set `false` to disable interval full-library incremental scans (startup still scans once). Runtime `GET/PUT /api/config/scan` overrides env without restart. |
| `SCAN_INTERVAL` | `1h` | Go duration for automatic incremental scans (clamped to `1m`–`168h`). |
| `TRUST_FORWARDED_HEADERS` | `false` | Set `1`, `true`, `yes`, or `on` to build absolute poster URLs from `X-Forwarded-Proto` / `X-Forwarded-Host`. |
| `VITE_API_BASE` | — | *(Frontend dev only)* Overrides the backend API host, e.g. `http://localhost:9307`. |

## SubHD

Enabled by default. Runtime `GET/PUT /api/config/subhd` overrides environment variables without restart.

| Variable | Default | Description |
|----------|---------|-------------|
| `SUBHD_ENABLED` | `true` | Set `false` to disable SubHD integration. |
| `SUBHD_BASE_URL` | `https://subhd.tv` | Base URL for SubHD requests. |
| `SUBHD_PROXY` | — | Optional proxy URL, e.g. `socks5://host:port`. |
| `SUBHD_MIN_INTERVAL` | `3s` | Minimum interval between SubHD download requests (throttle). |
| `SUBHD_SEARCH_MAX_PAGES` | `1` | Maximum search result pages fetched per query. |

## ASSRT (Optional)

Uses the official assrt.net JSON API (`https://assrt.net/api/doc`). Enabled automatically when `ASSRT_TOKEN` is set, unless `ASSRT_ENABLED=false`. Runtime `GET/PUT /api/config/assrt` overrides environment variables without restart; `POST /api/config/assrt/test` checks the token via the quota endpoint.

| Variable | Default | Description |
|----------|---------|-------------|
| `ASSRT_ENABLED` | auto | Explicit enable/disable override (`true` / `false`). |
| `ASSRT_TOKEN` | — | ASSRT API token from the assrt.net user panel (stored encrypted when set via Settings). |
| `ASSRT_BASE_URL` | `https://api.assrt.net` | ASSRT API base URL (mirror: `https://api.makedie.me`). |
| `ASSRT_PROXY` | — | Optional proxy URL, e.g. `socks5://host:port`. |
| `ASSRT_MIN_INTERVAL` | `3s` | Minimum interval between ASSRT API requests (quota is 20/min per token + IP). |

ASSRT has no curated title/collection pages; TV season batch search returns season-level search candidates instead (multi-file archives are ranked first when `filelist` is available).

## Sonarr (Optional)

Enabled automatically when both `SONARR_URL` and `SONARR_API_KEY` are set, unless `SONARR_ENABLED=false`.

| Variable | Default | Description |
|----------|---------|-------------|
| `SONARR_URL` | — | Sonarr base URL, e.g. `http://127.0.0.1:8989`. |
| `SONARR_API_KEY` | — | Sonarr API key. |
| `SONARR_ENABLED` | auto | Explicit enable/disable override (`true` / `false`). |

## Jellyfin (Optional)

Used for post-edit library notifications, embedded subtitle track listing, and video stream preview. Enabled automatically when both `JELLYFIN_URL` and `JELLYFIN_API_KEY` are set, unless `JELLYFIN_ENABLED=false`.

| Variable | Default | Description |
|----------|---------|-------------|
| `JELLYFIN_URL` | — | Jellyfin base URL, e.g. `http://127.0.0.1:8096`. |
| `JELLYFIN_API_KEY` | — | Jellyfin API key. |
| `JELLYFIN_ENABLED` | auto | Explicit enable/disable override (`true` / `false`). |
| `JELLYFIN_PATH_MAP` | — | Comma-separated `local:jellyfin` prefix mappings when bind-mount roots differ between containers. |
| `JELLYFIN_USER_ID` | — | Optional PlaybackInfo user GUID; when empty, an admin user is auto-selected. |
| `STREAM_TICKET_SECRET` | *(required in prod)* | HMAC secret for stream preview tickets; falls back to `ADMIN_TOKEN` in development. |
| `STREAM_TICKET_TTL` | `15m` | Lifetime of issued stream preview tickets. |
| `SETTINGS_SECRET` | — | Encrypts stored provider API keys in PostgreSQL; falls back to `ADMIN_TOKEN` when empty (decryption tries both). |
