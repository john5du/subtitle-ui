<p align="center">
  <img src="./frontend/public/icon.svg" alt="Subtitle UI icon" width="160" height="160" />
</p>

# subtitle-ui

A Go + Svelte 5 (Vite) web application for managing subtitle files alongside a Jellyfin-style media library. Built around Chinese subtitle workflows: browse movies and TV shows from sidecar NFO metadata, search and download from SubHD or ASSRT in-app (or jump to Zimuku / SubHD), upload or replace subtitles safely with `.bak` backups, convert SRT to ASS, normalize language labels, and optionally integrate Sonarr and Jellyfin.

中文文档：[`README.zh-CN.md`](./README.zh-CN.md)

## Features

- **Cinema poster wall & floating pagination** — full-width 2:3 poster walls for `movies/` and `tv/` with frosted-glass subtitle status badges, floating bottom pagination capsule, and multi-field sorting.
- **Full-workspace detail views** — blurred-poster cinema Hero for movies and TV shows, unified TV season control bar, two-column episode/subtitle split, and full-workspace season batch matching.
- **Subtitle providers & archive workflow** — in-app SubHD / ASSRT search and download (including TV season packs/candidates), one-click Zimuku/SubHD web links, and server-side `.zip` / `.7z` / `.rar` extraction.
- **Subtitle editing & normalization** — safe upload/replace/delete (automatic `.bak` backup), online preview, timing offset (SRT/VTT/ASS/SSA), SRT → ASS conversion with customizable template, and single-video or whole-season language tag normalization.
- **Sonarr & Jellyfin (optional)** — Sonarr missing-episode detection + `EpisodeSearch`; Jellyfin library refresh notifications, embedded track inspection, and stream-ticket playback preview (progressive / HLS).
- **Overview, Settings & MCP** — dedicated Overview page (library stats, directory warnings, embedded operation logs), 6-category Settings UI, automatic scheduled scans, and optional embedded Streamable MCP (`/mcp`) for AI agents.
- **Themes & i18n** — Light / Dark / System with one-click top-bar switching, plus English and 简体中文.

## Quick Start (Docker Compose)

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: subtitle
      POSTGRES_PASSWORD: subtitle
      POSTGRES_DB: subtitle_ui
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U subtitle -d subtitle_ui"]
      interval: 3s
      timeout: 3s
      retries: 20
    restart: unless-stopped

  subtitle-ui:
    image: ghcr.io/john5du/subtitle-ui:latest
    container_name: subtitle-ui
    depends_on:
      postgres:
        condition: service_healthy
    ports:
      - "9307:9307"
    environment:
      MOVIE_MEDIA_ROOT: /data/media/movies
      TV_MEDIA_ROOT: /data/media/tv
      APP_ENV: production
      DATABASE_URL: postgres://subtitle:subtitle@postgres:5432/subtitle_ui?sslmode=disable
      ADMIN_TOKEN: replace-me
      STREAM_TICKET_SECRET: replace-me-too
      UI_DIST: /app/frontend/out
    volumes:
      - /path/to/movies:/data/media/movies
      - /path/to/tv:/data/media/tv
    restart: unless-stopped

volumes:
  postgres-data:
```

Open `http://localhost:9307` and sign in with `ADMIN_TOKEN`. Media mounts must be writable because subtitles are written/replaced in-place. Change example secrets before shared deployment.

## Media Library Layout

Each scanned video needs a usable sidecar NFO, or for TV a series `tvshow.nfo` found by walking up from the episode directory. An NFO counts as usable when any of `<title>`, `<originaltitle>`, `<year>`, `<imdb_id>`, or `<tmdbid>` is non-empty. An empty title falls back to the video filename; year is not required. Videos with no usable NFO are skipped. Posters are optional.

```text
media/
  movies/
    The Midnight Compass (2023)/
      The Midnight Compass.mkv
      The Midnight Compass.nfo   # or movie.nfo
      poster.png                 # optional
  tv/
    Chronicle of Lanterns/
      tvshow.nfo                 # recommended
      poster.png                 # optional
      Season 1/
        Chronicle of Lanterns S01E01.mkv
        Chronicle of Lanterns S01E01.nfo
```

- **Videos**: `.mp4 .mkv .avi .mov .wmv .flv .m4v .mpeg .mpg`
- **Subtitles**: `.srt .ass .ssa .vtt .sub`
- **Posters** (`.jpg` `.png` `.bmp`): movies, next to the video — `poster`, `movie`, `folder`, `<base>-poster`, `<base>`, `cover`. TV, at the series root — `poster`, `folder`, `fanart`.

## Documentation

| Document | Contents |
|----------|----------|
| [`docs/configuration.md`](./docs/configuration.md) | Environment variables and SubHD / ASSRT / Sonarr / Jellyfin / MCP configuration |
| [`docs/api.md`](./docs/api.md) | Backend REST API endpoints and embedded Streamable MCP tools |
| [`docs/development.md`](./docs/development.md) | Local macOS development scripts, manual Docker run, and release workflow |
| [`docs/frontend-ui.md`](./docs/frontend-ui.md) | Frontend layout, navigation, poster wall, and detail workspace conventions |
| [`docs/frontend-dialogs.md`](./docs/frontend-dialogs.md) | Modal dialog sizes, structure, and help tip guidelines |
| [`docs/frontend-style-guide.md`](./docs/frontend-style-guide.md) | v2.0 visual language, theme tokens, and design rules |
| [`AGENTS.md`](./AGENTS.md) | Repository architecture and agent development notes |

## Notes

- Replace and delete operations automatically back up existing subtitle files before writing.
- Upload accepts subtitle files and archives (`.zip`, `.7z`, `.rar`). Listing and extraction run on the server; only `.srt`, `.ass`, `.ssa`, `.vtt`, and `.sub` entries inside an archive are installed.
- SRT to ASS conversion supports `auto`, `utf-8`, `utf-16le`, `utf-16be`, `gb18030`, and `big5`.
- This project is designed for personal/homelab use and is not production hardened.
