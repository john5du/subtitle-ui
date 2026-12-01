# Frontend UI conventions

Authoritative implementation contract for shared control density, global top navigation, poster-wall library shell, full-workspace detail views, Overview, Settings, and empty states. Modal dialog frames are covered in [`frontend-dialogs.md`](./frontend-dialogs.md), and visual tokens / design language are defined in [`frontend-style-guide.md`](./frontend-style-guide.md) and `frontend/src/app/globals.css`.

## Control density

| Density | Height | Prefer | Use when |
|---------|--------|--------|----------|
| **default** | `h-10` | `Button` default / `size="icon"`; `Input` / `SelectTrigger` default | Primary form fields, login, dialog primary CTA row |
| **toolbar** | `h-9` (or `h-8` in compact headers) | `Button size="icon-sm"` / `size="sm"`; `Input size="sm"`; `SelectTrigger size="sm"` | Top bar, filter bars, settings rows, detail action bars |
| **row-action** | `h-10` → `sm:h-8` | `rowActionIconClassName` / `rowActionTextClassName` from `control-sizes.ts`, or `Button size="sm"` with icon + label | Subtitle track cards, touch-friendly row ops |
| **micro** | `h-7`–`h-8` | One-off with clear context | Pager jump input, status pills, tertiary ghost |

Do **not** sprinkle raw `className="h-9 w-9"` / `className="h-9"` when a size prop exists.

Tokens: `frontend/src/components/ui/control-sizes.ts`

```ts
rowActionIconClassName
rowActionTextClassName
settingsRowMinClassName  // min-h-[56px]
```

## Global navigation

Implemented in `frontend/src/components/subtitle-manager/app-shell/subtitle-manager-shell.tsx`:

- Unified frosted-glass top bar (`bg-sidebar/85 backdrop-blur-xl`):
  - **Left**: Brand logo + `Subtitle UI` title.
  - **Center**: 4 navigation pills (`tv`, `movie`, `dashboard` overview, `settings`).
  - **Right**: Quick theme switcher (`system` → `light` → `dark` → `oled`) and sign-out button (when auth is enabled).
- Switching top-level tabs automatically closes any open movie or TV detail view.

## Library poster wall shell

Movie and TV series libraries render as full-width 2:3 poster walls sharing chrome via:

| Piece | Path |
|-------|------|
| Shell | `shared/library-list-shell.tsx` |
| Debounced query | `shared/use-debounced-draft-query.ts` |
| Search input | `shared/clearable-search-input.tsx` |
| Card grid math | `shared/card-grid.ts` + `use-card-grid-columns.ts` |
| Poster card | `shared/library-poster-card.tsx` |
| Sort control | `shared/library-sort-control.tsx` |
| Floating pager | `shared/pager-view.tsx` (`variant="floating"`) |

- Feature panels (`movie-list-panel.tsx`, `tv-series-list-panel.tsx`) only supply sort options, poster card props, and empty states.
- Poster cards display frosted-glass semantic status badges (`default` / `warning` for missing subtitles / `success` for complete TV series).
- Pagination floats centered over the bottom of the poster wall (`PagerView variant="floating"`, hidden on single-page views; scroll container reserves `pb-24` so the last row clears the capsule).

## Full-workspace detail views

Movie and TV details render directly inside the main workspace (keeping the underlying poster wall mounted with `hidden` so scroll and pagination state are preserved on return):

- **Shared alignment**: Both detail views use a full-bleed blurred-poster Cinema Hero (`cinema-hero`) with inner content aligned to `mx-auto w-full max-w-6xl px-4 sm:px-6`.
- **Keyboard return**: Both detail views support `Esc` to return to the library, safely guarded so it never triggers while uploading, typing in an input, or when a modal/listbox/menu is open.
- **Movie detail** (`movie/movie-subtitle-drawer.tsx`): Blurred Hero with back button, poster, metadata, external IMDb/TMDb links, labeled action bar (`SubHD 搜索`, `上传字幕`, `播放预览`, `规范化文件名`), and `SubtitleTrackCard` list.
- **TV detail** (`tv/tv-subtitle-drawer.tsx` + `tv/tv-subtitle-management-panel.tsx` + `tv/batch/`):
  - Unified Hero + fixed Season Control Bar (season pills when `<= 6` seasons or `<Select>` when `> 6` seasons, `单集管理 / 整季匹配` segmented toggle, `规范化文件名` & `批量删除` actions).
  - **Single-episode mode**: Two-column desktop split (`@container (min-width: 900px)`) with tonal rounded episode rail (`w-[290px] xl:w-[320px]`, Sonarr completeness badge at top) and embedded `SubtitleDetailsPanel` on the right.
  - **Season-batch mode**: Full-workspace `TvSeasonBatchUploadWorkspace` with sticky bottom action bar (no modal wrapper).

## Overview & Settings

- **Overview** (`dashboard/dashboard-panel.tsx`): Aligned to `max-w-6xl` with `overflow-y-auto [scrollbar-gutter:stable]`; includes scanner status pill, `扫描媒体库` CTA, 4 KPI cards, inline directory warnings list (with `+N` overflow indicator), and embedded paginated operation logs (`PagerView variant="inline"`).
- **Settings** (`settings/settings-panel.tsx`): Aligned to `max-w-6xl` with `overflow-y-auto [scrollbar-gutter:stable]`; desktop left sticky category nav (`220px`) + right content column (`max-w-3xl`), collapsing to horizontal pills on `< lg`. Six categories:
  1. `general` — Appearance (Language, Theme) & System (Database, Version)
  2. `scan` — Automatic library scan
  3. `providers` — SubHD
  4. `integrations` — Jellyfin & Sonarr
  5. `conversion` — SRT → ASS template & default encoding
  6. `mcp` — Streamable MCP toggle & client config

## Empty & settings rows

- **`EmptyPanel`** (`shared/empty-panel.tsx`) — centered muted empty state; `padded` adds `min-h-[var(--panel-min-h)]`.
- **`SettingsActionRow`** (`shared/settings-action-row.tsx`) — label + trailing controls (`px-4 py-3.5`); pass `bare` inside a divided `surface-panel`.

## Checklist (new UI)

1. Use `size="sm"` / `size="icon-sm"` props instead of raw `h-9` classes.
2. Prefer tonal surface contrast and whitespace over extra divider lines; use `--border` (translucent hairline) sparingly.
3. Align full-page workspace views to `mx-auto w-full max-w-6xl px-4 sm:px-6` and apply `[scrollbar-gutter:stable]` on scrollable pages with dynamic content height.
4. Compose `LibraryListShell` for any media poster wall; do not fork toolbar or floating pager.
5. Use `DialogContent size="sm|md|lg|xl"` + `DialogTitleWithHelp` for modal dialogs (`frontend-dialogs.md`).
6. Use `EmptyPanel` for empty states where the pattern fits.

## Related

- `docs/frontend-style-guide.md` — v2.0 visual language, color tokens, cinema Hero, typography
- `docs/frontend-dialogs.md` — modal sizes, footer, help tips
- `docs/frontend-state.md` — request lifecycle, caching, React Compiler rules
- `frontend/src/app/globals.css` — theme tokens and cinema utilities
