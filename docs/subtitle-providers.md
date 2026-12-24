# Subtitle providers (backend)

## Contract

`backend/internal/provider` defines the shared model:

- `provider.Source` — minimal provider: `ID()`, `Name()`, `Enabled()`, `Search(ctx, query, page)`, `Download(ctx, sid)`, `PageURL(sid)`.
- `provider.TitlePackSource` — optional capability for season/collection pack listings from a title page (`ListTitlePacks`).
- `provider.SeasonPackSource` — optional capability for providers without a title page that return season-pack search candidates (`SearchSeasonPacks`).
- Shared types: `SearchResult` (`sid` is provider-scoped), `SearchPage`, `TitlePage`, `DownloadedFile`, `ResolvedSubtitle`.
- Shared errors: `ErrDisabled`, `ErrRateLimited`, `ErrVerificationRequired`, `ErrDailyLimitReached`, `ErrTokenExpired`, archive errors, etc. Providers can attach user-facing guidance via `provider.MessageError{Category: ..., Message: ...}`.
- `provider.ResolveInstallable` and `provider.Registry` are shared; `provider/httpx` provides base URL/proxy validation, proxy HTTP transports, and a rate limiter.

## App layer

`app.Service` owns a `provider.Registry`. Generic use-cases:

- `SearchSubtitleProvider(ctx, providerID, videoID, opts)`
- `InstallFromSubtitleProvider(ctx, providerID, videoID, sid, opts)`
- `SearchSubtitleProviderSeasonPacks(ctx, providerID, videoID, opts)`
- `PrepareSubtitlePack(ctx, opts)` / `InstallSubtitlePack(ctx, opts)`
- `ListSubtitleProviders()` (discovery info + capabilities)

Provenance is stored as `<providerId>:<sid>:<file>\n<pageUrl>` in `sourceDetail`; installs still go through `installPreparedSubtitle` (locks, backup, Jellyfin notify). Built-in providers: `subhd` (HTML search + download API, title-page season packs, WeChat verification gate) and `assrt` (assrt.net JSON API with user token; season batch returns search candidates via `SeasonPackSource`).

REST surface:

- `GET /api/subtitles/providers`
- `GET /api/videos/{videoId}/subtitles/providers/{providerId}/search`
- `GET /api/videos/{videoId}/subtitles/providers/{providerId}/season-packs`
- `POST /api/videos/{videoId}/subtitles/providers/{providerId}/download`
- `POST /api/subtitles/providers/{providerId}/season-prepare|season-install`

Existing `/subhd/...` routes and `SearchSubHD*` app/MCP wrappers delegate to the generic methods.

## Adding a new provider

1. Add `backend/internal/provider/<id>/` implementing `provider.Source` (and `TitlePackSource` if applicable). Reuse `provider/httpx` for HTTP setup, and return shared provider errors (or `MessageError`).
2. Register it in `NewService` (`app/service.go`): `providers.Register(<id>.New(...))`.
3. Add configuration following `subhd_config.go`: env defaults in `config.Config`, DB overrides via `app_settings`, domain config struct(s), `GET|PUT /api/config/<id>` handler, hot-rebuild + `providers.Register(...)`. Keep secrets encrypted/redacted.
4. Add MCP tools that call the generic service methods (existing `subhd_*` tools are the reference).
5. Frontend: source picker + config panel can drive off `GET /api/subtitles/providers` and the generic routes. No backend-specific coupling is required.
