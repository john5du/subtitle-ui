# AGENTS.md

Go API + Svelte 5 (Vite) static UI for subtitle management against a Jellyfin-style media library (`movies/` + `tv/` + sidecar NFO). Production: one Go binary serves API and `frontend/out` on `:9307`.

## Commands

```bash
# Dev (macOS; needs go, bun, node, lsof, curl)
cp scripts/.env.example scripts/.env   # once; fill secrets (gitignored)
./scripts/dev-up.sh          # FE :3300, BE :9307; loads scripts/.env; logs/pids in tmp/
./scripts/dev-down.sh        # optional: --kill-by-port
./scripts/dev-restart.sh     # down --kill-by-port then up (reloads .env / CORS)

# Manual
go run ./backend/cmd/server
cd frontend && bun install && bun run dev

# Verify (CI: go test + frontend test/lint/typecheck/build)
go test ./backend/...
go test ./backend/internal/store -run TestName
cd frontend && bun run lint
cd frontend && bun run build   # static export → frontend/out
```

- Package manager is **bun@1.5.0** (`frontend/package.json` `packageManager`). Use `bun`, not npm/yarn.
- Store tests require `TEST_POSTGRES_DSN` or `DATABASE_URL` (creates a per-test schema, then drops it). CI sets `TEST_POSTGRES_DSN` against a Postgres 16 service.
- Local env: `dev-up` / `dev-restart` load `scripts/.env` then `scripts/.env.local` via `scripts/lib/load-env.sh` (shell-exported vars win). Real `scripts/.env` is gitignored; commit only `scripts/.env.example`.
- Local FE→BE mutating requests need CORS. `dev-up` sets `CORS_ALLOWED_ORIGINS` for `localhost:3300` / `127.0.0.1:3300` when unset. Reuse of an already-running backend does **not** refresh env — use `dev-restart`.
- Optional FE API override: `VITE_API_BASE=http://localhost:9307`.
- Auto scan (default **on**, 1h): env `SCAN_AUTO_ENABLED` / `SCAN_INTERVAL`; runtime `GET/PUT /api/config/scan` `{ enabled, interval }` (DB overrides env, no restart); Settings UI. Startup still scans once; ticker waits one interval then full-library incremental `RunScan`. Overlap with manual/MCP scan skips (`scan already running`). Interval 1m–168h. A successful scan with no library change (`added`/`removed`/`updated` all zero) does not write an operation log; errors, cancels, and the wipe guard still do. `scan_runs` is always recorded.
- MCP (Streamable HTTP, default **off**): embedded in the Go process for AI agents.
  - Endpoint: `POST/GET http://host:9307/mcp` with `Authorization: Bearer <ADMIN_TOKEN>` (same token as REST); disabled → 503
  - Env bootstrap: `MCP_ENABLED=true` to start on; runtime `GET/PUT /api/config/mcp` `{ enabled, endpoint }` (DB overrides env, no restart); Settings UI
  - Tools call `app.Service` in-process (library list/get, scan, subtitle read/delete/convert/offset/normalize, install from media-root path, SubHD search/download/season pack prepare+install, agent bilingual translate via cues)
  - Package: `backend/internal/mcp`; tests: `go test ./backend/internal/mcp/...`
  - Client example (Cursor / remote MCP): URL `http://127.0.0.1:9307/mcp` + Bearer header
  - Prefer `normalize_plan_*` before `normalize_apply_*`; SubHD season: `subhd_season_prepare` → review mappings → `subhd_season_install`
  - `install_subtitle_from_path` only allows paths under movie/TV media roots
  - Agent translate (SRT only, agent does translation): `read_subtitle_cues` (paginated) → `install_translated_cues_preview` → `install_translated_cues` with `{index,text}` + confirmToken; timing from source; default bilingual `zh&en`
  - MCP safety: dangerous tools require `*_preview` → `confirmToken` (HMAC, ~10m TTL). Audit logs: `list_operation_logs` / `get_operation_log` (optional `action` filter). Rollback: `rollback_operation_preview` → `rollback_operation` (by opId; uses backup_path). Backups: `list_subtitle_backups`, `cleanup_subtitle_backups_preview`/`cleanup_subtitle_backups`. Logs prune: `clear_operation_logs_preview`/`clear_operation_logs` (optional `action`; empty deletes every type, `keepDays` still applies). REST: `GET /api/logs?action=`, `GET /api/logs/actions`, `DELETE /api/logs?action=` (omit `action` to clear all), `GET /api/logs/{id}`, `POST /api/logs/{id}/rollback`
- Video stream preview (ArtPlayer + optional hls.js; requires Jellyfin enabled):
  - UI play-preview button only when Jellyfin is enabled (no local ffmpeg; audio via Jellyfin when needed)
  - `POST /api/videos/{id}/stream-ticket` (Bearer) → `{ ticket, expiresAt, url, kind }` (`kind`: `progressive`|`hls`; 503 if Jellyfin off / item not found)
  - Issue path: `FindItemIDByPath` (Path-only, paginated) → Jellyfin `POST /Items/{id}/PlaybackInfo` with AAC-preferring DeviceProfile → ticket **v2** embeds mode + upstream path
  - `kind=progressive`: `GET /api/videos/{id}/stream?ticket=` proxies JF static/direct stream (Range)
  - `kind=hls`: `GET /api/videos/{id}/hls/master?ticket=` + `/hls/seg?ticket=&u=` proxies JF HLS and rewrites m3u8 (API key never exposed to browser)
  - Forces browser-friendly audio when needed (e.g. EAC3→AAC on Jellyfin); video may stay copy
  - Upstream media statuses 2xx / 404 / 416 passed through on progressive/segments; no playback progress reporting
  - `STREAM_TICKET_SECRET` is required in production; development falls back to `ADMIN_TOKEN`. `STREAM_TICKET_TTL` defaults to 15m.
  - `SETTINGS_SECRET` encrypts stored Sonarr/Jellyfin API keys. Empty → `ADMIN_TOKEN`. Decrypt tries SETTINGS_SECRET then ADMIN_TOKEN (safe to rotate). Encrypt failure is an error (never stores plaintext).
- ASSRT (assrt.net) subtitle provider (optional, enabled when token set):
  - Official JSON API `https://api.assrt.net` (mirror `https://api.makedie.me`); token from assrt.net user panel.
  - Env: `ASSRT_ENABLED` (auto), `ASSRT_TOKEN`, `ASSRT_BASE_URL`, `ASSRT_PROXY`, `ASSRT_MIN_INTERVAL` (default `3s`).
  - Runtime config (DB overrides env, no restart): `GET/PUT /api/config/assrt` `{ enabled, token, tokenSet, baseUrl, proxy, defaultBaseUrl }`; `POST /api/config/assrt/test` (quota check). Token encrypted at rest and redacted on GET; blank PUT token keeps saved token.
  - Registered provider id `assrt`; generic `/api/videos/{id}/subtitles/providers/assrt/search|download` and `/api/subtitles/providers/assrt/season-prepare|season-install` work.
  - TV season batch uses `SeasonPackSource` season search candidates (no title page / Douban id). MCP: `assrt_search`, `assrt_download_preview`/`assrt_download`, `assrt_season_prepare`, `assrt_season_install_preview`/`assrt_season_install`.
  - Settings → Providers → ASSRT panel (token, base URL, proxy, test connection). Frontend subtitle download dialog switches enabled providers via `GET /api/subtitles/providers`.
- SubHD auto-download (backend, default **on**):
  - Env bootstrap: `SUBHD_ENABLED=false` to disable; `SUBHD_BASE_URL`; `SUBHD_PROXY=socks5://host:port`
  - Runtime config (DB overrides env, no restart): `GET/PUT /api/config/subhd` `{ enabled, baseUrl, proxy }` (GET also includes `parse` HTML telemetry)
  - Settings UI on dashboard config page (shows parse warnings when SubHD markup drifts)
  - `SUBHD_MIN_INTERVAL=3s` (download API throttle)
  - `SUBHD_SEARCH_MAX_PAGES=1`
  - `GET /api/videos/{id}/subtitles/providers/subhd/search?q=&page=`
  - `POST /api/videos/{id}/subtitles/providers/subhd/download` JSON `{ "sid", "label?", "replaceId?", "archiveEntry?" }`
  - `GET /api/videos/{id}/subtitles/providers/subhd/season-packs`
  - `POST /api/subtitles/providers/subhd/season-prepare` / `season-install` (TV season pack flow)
  - Installs sidecar next to video (`source=download`). Archives: zip/7z/rar (pure-Go via `internal/archive`). Rate-limit / captcha handled server-side.
  - WeChat download gate: `POST /api/subtitles/providers/subhd/wechat/code` → `{ code, expiresInSeconds, account, qrUrl }`; `GET /api/subtitles/providers/subhd/wechat/status` → `{ verified }`. Session cookies (`wxg` etc.) are persisted encrypted in `app_settings` (`subhd.session_cookies`) for ~30 days; Settings → SubHD UI shows the code/QR and polls. `wechatRequired`/`turnstileRequired`/`dailyLimitReached` download responses map to 400 with actionable messages instead of 500.
- Archives (server-side list/extract; not client JS unzip):
  - `POST /api/archives/subtitle-entries` multipart `file` → `{ entries }`
  - `POST /api/archives/extract` multipart `file` + `entry`/`archiveEntry`
  - `POST /api/subtitles/batch-from-archive` multipart `file` + JSON `mappings` (TV season batch)
- Subtitle language normalize:
  - `POST /api/videos/{id}/subtitles/normalize/plan|apply`
  - `POST /api/tv/series/subtitles/normalize/plan|apply` (series path/key + season)
- Sonarr TV completeness (optional):
  - Env bootstrap: `SONARR_URL` (e.g. `http://127.0.0.1:8989`), `SONARR_API_KEY`, optional `SONARR_ENABLED=false`
  - Runtime config (DB overrides env, no restart): `GET/PUT /api/config/sonarr` `{ enabled, url, apiKey }`
  - Settings UI on dashboard config page
  - Enabled when URL+key set (unless explicitly disabled)
  - `GET /api/tv/series/completeness?path=&key=&season=` — local vs Sonarr missing episodes (monitored + aired only)
  - `POST /api/tv/series/sonarr/search` JSON `{ path|key, season, episodes?, allMissing? }` — queues Sonarr `EpisodeSearch`
  - Match order: series path → `series_tmdb_id` → `series_imdb_id`
  - Present set is local scan (not Sonarr `hasFile`). UI: TV season/episode panel only.
- Jellyfin (optional; subtitle notify + video play-preview stream proxy + watch badges):
  - Env bootstrap: `JELLYFIN_URL` (e.g. `http://127.0.0.1:8096`), `JELLYFIN_API_KEY`, optional `JELLYFIN_ENABLED=false`, `JELLYFIN_PATH_MAP=local:jellyfin,...`, optional `JELLYFIN_USER_ID` (PlaybackInfo + watch-state user; empty auto-picks admin via `GET /Users`)
  - Runtime config (DB overrides env, no restart): `GET/PUT /api/config/jellyfin` `{ enabled, url, apiKey, pathMap }`
  - Settings UI on dashboard config page
  - Enabled when URL+key set (unless explicitly disabled)
  - After subtitle upload/replace/delete/convert/offset/normalize (and SubHD install via those paths): async `POST /Library/Media/Updated` with mapped video path; on failure fallback `Items/{id}/Refresh?metadataRefreshMode=ValidationOnly`
  - Path map required when subtitle-ui and Jellyfin see different bind-mount roots; failures only log (`jellyfin_notify` op), never fail the subtitle write
  - Video preview: backend proxies static stream only (see stream-ticket above); no Sessions/Playing progress
  - Watch state (read-only, not stored in DB): `GET /api/videos` and `GET /api/videos/{id}` (and MCP `list_videos` / `get_video`) may include `playback: { played, inProgress }` from `GET /Users/{userId}/Items` (`Filters=IsPlayed` + `IsResumable`, Path+UserData, ~2m memory cache). UI: movie list + TV episode rows only. Fail-open if Jellyfin is off/slow. Same user as PlaybackInfo.
  - Embedded subtitle languages (read-only): `GET /api/videos/{id}/subtitles/embedded` → `{ tracks: [{ index, language, title, displayTitle, codec, isForced, isDefault, isText }] }` via JF `PlaybackInfo` MediaStreams (`IsExternal=false`); 503 if Jellyfin off

## Subtitle provider abstraction (backend)

- Shared contract/types: `backend/internal/provider` (`Source`, optional `TitlePackSource`, `Registry`, shared errors/archive resolution) and `backend/internal/provider/httpx` (base URL/proxy validation, proxy transport, rate limiter).
- Providers register in `app.Service.providers`; generic operations go through `SearchSubtitleProvider`, `InstallFromSubtitleProvider`, `PrepareSubtitlePack`, `InstallSubtitlePack`, `SearchSubtitleProviderSeasonPacks`. REST routes are `/api/videos/{id}/subtitles/providers/{providerId}/search|download|season-packs` and `/api/subtitles/providers/{providerId}/season-prepare|season-install`; `GET /api/subtitles/providers` lists registered providers/capabilities. Legacy `subhd` wrappers/routes stay for compatibility.
- Add a source: implement `provider.Source` (plus `TitlePackSource` for season packs) in `backend/internal/provider/<id>`, register it in `NewService`, add provider config/settings following `subhd_config.go` + `/api/config/subhd`, and optionally add MCP/UI wrappers. See `docs/subtitle-providers.md`.
- Provider-specific features stay optional: SubHD's WeChat verification gate is an app-side capability interface; parse telemetry remains SubHD-specific.

## Layout

| Path | Role |
|------|------|
| `backend/cmd/server` | Process entry |
| `backend/internal/api` | HTTP routes/handlers (+ mounts `/mcp`) |
| `backend/internal/mcp` | MCP Streamable HTTP tools (library, scan, subtitles, SubHD) |
| `backend/internal/app` | Service / use-cases (scan, upload, convert, offset, normalize, archives, stream, logs, SubHD, Sonarr, Jellyfin) |
| `backend/internal/store` | PostgreSQL store and migrations |
| `backend/internal/scanner` | Disk scan (video + NFO + posters + subtitles) |
| `backend/internal/subtitle` | Paths, ASS conversion, timing offset, language normalize |
| `backend/internal/archive` | zip/7z/rar list + extract (pure-Go; used by upload/SubHD) |
| `backend/internal/provider` | Provider contract/registry/errors/archive resolve + `httpx` helpers |
| `backend/internal/provider/subhd` | SubHD search/download client (on by default) |
| `backend/internal/provider/sonarr` | Optional Sonarr client (series match, episode list, EpisodeSearch) |
| `backend/internal/provider/jellyfin` | Optional Jellyfin client (media updated + item refresh + PlaybackInfo stream + UserData watch state) |
| `backend/internal/config` | Env config |
| `backend/internal/version` | `const Value` — release source of truth (with FE package version) |
| `frontend/src` | Vite entry (`main.ts`, `App.svelte`, `app.css`) + Svelte UI |
| `frontend/src/hooks/use-subtitle-manager` | Client state + controllers |
| `frontend/src/lib` | API client, i18n, archive helpers (call server; no client unzip) |
| `frontend/src/components/subtitle-manager` | UI panels/dialogs |
| `scripts/dev-*.sh` | Local process orchestration |
| `docker-compose.yml` | Dev-only Postgres (`127.0.0.1:5432`, postgres:16) |
| `media/` | Local media roots (gitignored); defaults `./media/movies`, `./media/tv` |
| `tmp/` | Local logs and pids (gitignored) |

`frontend/vite.config.ts`: static SPA build (`bun run build`) writes `./out`. Go default `UI_DIST=./frontend/out`.

## Config gotchas

- DB: PostgreSQL only. `DATABASE_URL` is required. Local default: `docker compose up -d postgres` (dev-only, binds `127.0.0.1:5432`; credentials in `scripts/.env.example`). `dev-up` starts it and waits for health when `DATABASE_URL` is unset.
- `ADMIN_TOKEN`: admin API token (default `change-me` when unset). Rejected unless set to a strong secret, or (non-production only) `ALLOW_INSECURE_DEFAULT_ADMIN_TOKEN=true`. `./scripts/dev-up.sh` sets the opt-in when unset. Bearer required on `/api/*` and `/mcp` except public paths: `GET /api/health`, `GET /api/videos/{id}/poster`, and ticket media `GET|HEAD` `.../stream`, `.../hls/master`, `.../hls/seg` (ticket query param; `POST .../stream-ticket` still needs Bearer). FE login page stores token in `localStorage` (`subtitle-ui:admin-token`).
- Sonarr/Jellyfin GET config never returns full API keys (`apiKey` empty + `apiKeySet`); empty `apiKey` on PUT/test keeps the stored key.
- `SETTINGS_SECRET` encrypts those stored keys. Empty → `ADMIN_TOKEN`. Decrypt tries SETTINGS_SECRET then ADMIN_TOKEN. Encrypt errors fail the save (no plaintext fallback).
- Media roots must be **writable** (subtitle write/replace/backup in place).
- Scanner requires a parseable NFO: movies `{base}.nfo` / `movie.nfo`; TV also walks up for `tvshow.nfo`. Accepts NFO if any of title / originaltitle / year / imdb / tmdb is non-empty; empty title → video basename; year optional. No usable NFO → video skipped.
- Subtitle replace/delete/offset backup existing files before mutating.

## Release / version

- Release is manual only: run `.github/workflows/docker-publish.yml` via `workflow_dispatch`. Input `level` is `patch` (default), `minor`, or `major`, applied to the version files.
- Pipeline: `go test ./backend/...` + frontend `bun test` / lint / typecheck → bump version → build/push `ghcr.io/john5du/subtitle-ui` → commit version sync → tag `vX.Y.Z` → GitHub Release. Release notes are commit subjects since the previous tag (oldest first), skipping `chore: sync version files…`.
- Pushing to `main` does not publish. `.github/workflows/ci.yml` still runs on push and pull requests.
- Keep **in sync**: `backend/internal/version/version.go` (`const Value`) and `frontend/package.json` `version`. Mismatch fails the release job.
- Prefer Conventional Commits. Do not push casual WIP to `main`.

## Agent notes

- Frontend: Svelte 5 + Vite + Tailwind 4 + bits-ui (`frontend/src/components/ui`, `@lucide/svelte`, `@/lib/i18n`, `@/lib/theme`). Svelte 5 runes only (`$props`/`$state`/`$derived`/`$effect`/snippets); no React/Next. `bun run typecheck` runs `svelte-check`. Frontend dev-only API override: `VITE_API_BASE`.
- Frontend unit tests: `cd frontend && bun test` (Bun test runner). Prefer pure-function tests.
- Prefer focused `go test` packages under `backend/internal/...` while iterating.
- After FE changes that ship in the container, `bun run build` must succeed (static export).
- Do not commit secrets, `tmp/`, `media/`, or `frontend/out`.
- Frontend UI conventions: `DESIGN.md` (locked Hallmark design system & OKLCH tokens in `frontend/src/tokens.css`), `docs/frontend-ui.md` (control density, fused desktop bar / mobile tab bar, poster wall, detail workspaces, empty/settings rows), `docs/frontend-style-guide.md`, and `docs/frontend-dialogs.md` (modal `sm|md|lg|xl`, `DialogTitleWithHelp` / `DialogHelpTip`).
- Language label contract: shared fixtures in `testdata/language/*.json` — update both Go (`backend/internal/subtitle/language_contract_test.go`) and FE (`frontend/src/lib/language-contract.test.ts`) when changing detection/normalization rules.
