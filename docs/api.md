# Backend API & MCP

## Authentication

Most `/api/*` routes require `Authorization: Bearer <ADMIN_TOKEN>`.

**Public routes (no Bearer header required):**

- `GET /api/health`
- `GET /api/videos/{id}/poster`
- `GET|HEAD /api/videos/{id}/stream?ticket=`
- `GET|HEAD /api/videos/{id}/hls/master?ticket=`
- `GET|HEAD /api/videos/{id}/hls/seg?ticket=&u=`

*(Note: `POST /api/videos/{videoId}/stream-ticket` still requires Bearer auth.)*

## MCP (AI Agents)

Embedded Streamable MCP runs in the same Go process (disabled by default):

- **Endpoint**: `/mcp` (requires `Authorization: Bearer <ADMIN_TOKEN>`; returns `503` when disabled)
- **Bootstrap**: `MCP_ENABLED=true` or runtime `GET|PUT /api/config/mcp` (`{ enabled, endpoint }`; DB overrides env, also configurable in Settings)
- **Connection**: URL `http://127.0.0.1:9307/mcp` with `Authorization: Bearer <ADMIN_TOKEN>`

These tools do not take a confirm token:

- Library and scan: `list_videos`, `get_video`, `list_tv_series`, `version_info`, `scan_status`, `discover_directories`
- Subtitles: `read_subtitle_content`, `read_subtitle_cues`, `normalize_plan_video`, `normalize_plan_season`
- SubHD: `subhd_search`, `subhd_season_packs`, `subhd_season_prepare` (downloads the pack and suggests mappings; it does not install)
- ASSRT: `assrt_search`, `assrt_season_prepare` (downloads the pack candidate and suggests mappings; it does not install)
- Logs and backups: `list_operation_logs`, `get_operation_log`, `list_subtitle_backups`

Mutating tools require the matching `*_preview` call and its `confirmToken` (HMAC, about 10 minutes). Send the same arguments to preview and apply. `scan_files` is mutating: it is not a read tool.

| Preview | Apply |
|---------|-------|
| `scan_files_preview` | `scan_files` |
| `delete_subtitle_preview` | `delete_subtitle` |
| `convert_subtitle_to_ass_preview` | `convert_subtitle_to_ass` |
| `offset_subtitle_timing_preview` | `offset_subtitle_timing` |
| `normalize_apply_video_preview` | `normalize_apply_video` |
| `normalize_apply_season_preview` | `normalize_apply_season` |
| `install_subtitle_from_path_preview` | `install_subtitle_from_path` |
| `install_translated_cues_preview` | `install_translated_cues` |
| `subhd_download_preview` | `subhd_download` |
| `subhd_season_install_preview` | `subhd_season_install` |
| `assrt_download_preview` | `assrt_download` |
| `assrt_season_install_preview` | `assrt_season_install` |
| `rollback_operation_preview` | `rollback_operation` |
| `cleanup_subtitle_backups_preview` | `cleanup_subtitle_backups` |
| `clear_operation_logs_preview` | `clear_operation_logs` |

`normalize_plan_*` has no preview step; run the plan before `normalize_apply_*`. Season packs: `subhd_season_prepare` → review mappings → `subhd_season_install_preview` → `subhd_season_install`. There is no `subhd_season_prepare_preview`. Agent translation (SRT only, timing locked to the source, default `label` `zh&en`): `read_subtitle_cues` → `install_translated_cues_preview` → `install_translated_cues`.

The same rollback is available over REST at `POST /api/logs/{id}/rollback`. It returns `409` when a subtitle has changed or a restore path is occupied. Older operations that lack enough information to verify the resulting file also return `409`. Any recorded backup is still available for manual recovery.

## Core

- `GET /api/health`
- `GET /api/version`
- `POST /api/scan/directories` — discover media subdirectories containing video/metadata files
- `GET /api/scan/directories` — last discovered directory result
- `POST /api/scan/files` accepts `movieDirs[]` and `tvDirs[]`. When both lists are empty the scan covers the entire library. Otherwise it scans only the supplied directories. The returned `videoCount` is the library total.
- `GET /api/scan/status`
- `GET /api/logs` — query: optional `page`, `pageSize` (`limit` is accepted when `pageSize` is omitted), `action`, `videoId`, `source`, `tool`
- `GET /api/logs/{id}`
- `DELETE /api/logs`
- `POST /api/logs/{id}/rollback` — rollback a recorded subtitle operation

## Config

- `GET|PUT /api/config/subtitle-conversion` — `{ assTemplate, defaultAssTemplate, sourceEncodingDefault, updatedAt }`
- `GET|PUT /api/config/scan` — `{ enabled, interval }` (Go duration, `1m`–`168h`; default on / `1h`)
- `GET|PUT /api/config/subhd` — `{ enabled, baseUrl, proxy }`
- `GET|PUT /api/config/assrt` — `{ enabled, token, tokenSet, baseUrl, proxy, defaultBaseUrl, updatedAt }` (`token` is never returned in full; empty `token` on PUT keeps the saved token)
- `POST /api/config/assrt/test` — tests draft ASSRT settings against `/v1/user/quota`
- `GET|PUT /api/config/sonarr` — `{ enabled, url, apiKey }` (`apiKey` omitted on GET with `apiKeySet`; empty PUT preserves stored key)
- `POST /api/config/sonarr/test`
- `GET|PUT /api/config/jellyfin` — `{ enabled, url, apiKey, pathMap }` (same `apiKey` masking behavior)
- `POST /api/config/jellyfin/test`
- `GET|PUT /api/config/mcp` — `{ enabled, endpoint }`

## Library

- `GET /api/videos` — query: `mediaType=movie|tv`, optional `q`, `dir`, `seriesKey`, `page`, `pageSize`, `sortBy` (`year`, `releaseDate`, `title`, `updatedAt`, `subtitleCount`), `sortOrder`
- `GET /api/videos/{videoId}`
- `POST /api/videos/playback` accepts `{"videoIds":["…"]}` with 1–200 IDs. The response maps each ID to a playback badge or `null` to clear it. Keep the current badge for omitted IDs.
- `GET /api/videos/{videoId}/poster` serves the original by default. Append `w=320` or `w=640` to the returned `posterUrl` for an aspect-preserving JPEG thumbnail. Retain its `v` parameter for immutable caching. An unversioned or stale URL requires revalidation.
- `GET /api/tv/series` — optional `q`, `page`, `pageSize`, `sortBy` (`year`, `airDate`, `title`, `updatedAt`, `videoCount`, `noSubtitleCount`), `sortOrder`
- `GET /api/tv/series/completeness` — query: `path` or `key`, required `season` (Sonarr)
- `POST /api/tv/series/sonarr/search` — body: `path`/`key`, `season`, optional `episodes[]` or `allMissing`

For TV episodes, pass the `key` from `GET /api/tv/series` as `seriesKey` to select exactly one show. If supplied together, `dir` and `seriesKey` must identify the same series. A directory filter alone matches complete directory components.

Scans store TV `season` and `episode` numbers using the episode NFO first, then filename, directory and title hints. Season 0 represents specials. Unidentified episodes omit both numbers and remain available for manual matching. The first scan following migration 16 reprocesses existing TV episodes.

When Jellyfin is enabled, video responses use cached `playback` data. If `playbackPending` is true, the UI can request the updated badges through `POST /api/videos/playback` while showing the list. Refreshes share a single upstream request sequence. Failures preserve the last successful snapshot and allow a retry after 30 seconds.

## Subtitles

- `POST /api/videos/{videoId}/subtitles` — multipart `file`, optional `label`, `replaceId`, `convertTo=ass`, `sourceEncoding`
- `GET /api/videos/{videoId}/subtitles/{subtitleId}/content`
- `POST /api/videos/{videoId}/subtitles/{subtitleId}/convert` — body: `targetFormat=ass`, optional `sourceEncoding`
- `POST /api/videos/{videoId}/subtitles/{subtitleId}/timing/offset` — body: `offsetMs`
- `DELETE /api/videos/{videoId}/subtitles/{subtitleId}`
- `POST /api/videos/{videoId}/subtitles/normalize/plan|apply`
- `POST /api/tv/series/subtitles/normalize/plan|apply` — body scopes series + season
- `GET /api/videos/{videoId}/subtitles/embedded` — Jellyfin embedded tracks (`503` if Jellyfin is disabled)

## Subtitle providers

Providers are keyed by lowercase `providerId` (`subhd` and `assrt` are built in; the legacy `/providers/subhd/...` paths map to the same handlers).

- `GET /api/subtitles/providers` → `{ items: [{ id, name, enabled, capabilities[] }] }` (capabilities: `search`, `download`, optional `season_packs`, `verification_gate`)
- `GET /api/videos/{videoId}/subtitles/providers/{providerId}/search?q=&page=`
- `POST /api/videos/{videoId}/subtitles/providers/{providerId}/download` — JSON `{ sid, label?, replaceId?, archiveEntry? }`
- `GET /api/videos/{videoId}/subtitles/providers/{providerId}/season-packs` — requires `season_packs` capability
- `POST /api/subtitles/providers/{providerId}/season-prepare`
- `POST /api/subtitles/providers/{providerId}/season-install`

SubHD-only capabilities (not part of the generic provider contract): `GET|PUT /api/config/subhd`, `POST /api/subtitles/providers/subhd/wechat/code`, `GET /api/subtitles/providers/subhd/wechat/status`.

## Archives

- `POST /api/archives/subtitle-entries` — multipart `file` → `{ entries }`
- `POST /api/archives/extract` — multipart `file` + `entry` / `archiveEntry`
- `POST /api/subtitles/batch-from-archive` — multipart `file` + JSON `mappings`

## Stream Preview (Jellyfin)

- `POST /api/videos/{videoId}/stream-ticket` → `{ ticket, expiresAt, url, kind }` (`progressive` | `hls`)
- `GET|HEAD /api/videos/{videoId}/stream?ticket=`
- `GET|HEAD /api/videos/{videoId}/hls/master?ticket=`
- `GET|HEAD /api/videos/{videoId}/hls/seg?ticket=&u=`
