# Frontend UI conventions

Authoritative implementation contract for shared control density, responsive global navigation, poster-wall library shell, full-workspace detail views, Overview, Settings, and empty states. Modal dialog frames are covered in [`frontend-dialogs.md`](./frontend-dialogs.md), and the locked visual token system lives in [`DESIGN.md`](../DESIGN.md), [`frontend-style-guide.md`](./frontend-style-guide.md), and `frontend/src/tokens.css`.

## Control density

| Density | Height | Prefer | Use when |
|---------|--------|--------|----------|
| **default** | `h-9` → `lg:h-10` | `Button` / `Input` / `SelectTrigger` default | Form fields, dialog primary CTA row |
| **toolbar** | `h-9` (or `h-8` in compact headers) | `Button size="icon-sm"` / `size="sm"`; `Input size="sm"`; `SelectTrigger size="sm"` | Top bar, filter bars, settings rows, detail action bars |
| **row-action** | `h-9` → `sm:h-8` | `rowActionIconClassName` from `control-sizes.ts`, or `Button size="sm"` with icon + label | Subtitle track cards, touch-friendly row ops |
| **micro** | `h-7`–`h-8` | One-off with clear context | Pager jump input, status pills, tertiary ghost |

On coarse pointers use real hit areas: a `36px` floor for compact controls, `40px` for menu items and options, `44px` for bottom navigation. Keep text entry at `16px` on phones and touch devices to avoid focus zoom.

Do **not** sprinkle raw `className="h-9 w-9"` / `className="h-9"` when a size prop exists.

Tokens: `frontend/src/components/ui/control-sizes.ts`

```ts
rowActionIconClassName
settingsRowMinClassName  // min-h-12 lg:min-h-14
```

## Global navigation

Implemented in `frontend/src/components/subtitle-manager/app-shell/subtitle-manager-shell.svelte`:

- **Tablet and desktop (`md+`) — Single 48px fused top bar (56px at `xl+`)** (`bg-sidebar border-b border-border`):
  - **Left**: Brand icon + `Subtitle UI vX.Y.Z` (`lg+`) and 4 pill navigation tabs (`tv`, `movie`, `dashboard` overview, `settings`) with labels and no inline counts. Icons appear from `960px` to leave room for search on tablets.
  - **Right**: When viewing a poster wall, hosts compact inline Search (`ClearableSearchInput`), Sort (`LibrarySortControl`), and Refresh beside Theme switcher and Sign out. On detail, Overview, and Settings views, collapses cleanly to Theme switcher + Sign out.
- **Mobile (`< md`) — Bottom tab bar + 1-row library bar**:
  - Bottom fixed flex tab bar (`grid-cols-4`, hidden when a full-screen movie or TV detail view is open) carries the 4 primary destinations with `44px` touch targets and safe-area bottom inset. Labels sit below the icons on narrow phones and beside them from `380px`.
  - Sign out is also exposed inside Settings → General → System so mobile users have a clear sign-out path.
- Switching top-level tabs automatically closes any open movie or TV detail view.

## Library poster wall shell

Movie and TV series libraries render as full-width 2:3 poster walls sharing chrome via:

| Piece | Path |
|-------|------|
| Shell | `shared/library-list-shell.svelte` |
| Debounced query | `shared/use-debounced-draft-query.svelte.ts` |
| Search input | `shared/clearable-search-input.svelte` |
| Card grid math | `shared/card-grid.ts` + `use-card-grid-columns.svelte.ts` |
| Poster card | `shared/library-poster-card.svelte` |
| Sort control | `shared/library-sort-control.svelte` |
| Floating pager | `shared/pager-view.svelte` (`variant="floating"`) |

- Feature panels (`movie-list-panel.svelte`, `tv-series-list-panel.svelte`) share canonical sort options from `shared/library-sort-control.ts` and only supply poster card props and empty states.
- On `md+`, search/sort/refresh live in the single fused top bar (`LibraryListShell` renders no second desktop header); on `< md`, `LibraryListShell` renders one compact single-row bar (`[Search] [Sort] [Order] [Refresh]`). The sort field collapses to an icon with an accessible label when its toolbar is narrow.
- The poster grid starts at two columns and reaches 3/4/5/6 columns at 328/504/708/924px of **available content width**. Larger grids use a `176px` minimum. `cardGridColumnsFromWidth` drives both `--poster-columns` and page size to keep rows complete.
- Poster cards display solid high-contrast semantic status pills (`default` / `warning` for missing subtitles / `success` for complete TV series) with a single `-2px` container lift on hover. Apply the bottom scrim only to artwork. Missing and failed posters use a plain placeholder.
- Pagination and total count float centered over the bottom of the poster wall (`PagerView variant="floating"`, solid elevated `bg-card` capsule: shows pagination controls + hairline divider + total count on multi-page views, a compact total-count pill on single-page views when `total > 0`, and hides when empty; scroll container reserves `pb-16 lg:pb-24` whenever the capsule is visible). Above seven pages, the current page is editable on phones as well.

## Full-workspace detail views

Movie and TV details render directly inside the main workspace (keeping the underlying poster wall mounted with `hidden` so scroll and pagination state are preserved on return):

- **Shared alignment**: Both detail views open with a solid elevated `bg-card` header band (`border-b border-border`) whose inner content aligns to `mx-auto w-full max-w-6xl px-3 sm:px-4 xl:px-6`. From `sm` to below `xl`, the back arrow and external links flank the media identity.
- Use `shared/media-heading.svelte` for the title, distinct original title, year and status badges. The optional movie path comes last.
- **Keyboard return**: Both detail views support `Esc` to return to the library, safely guarded so it never triggers while uploading, typing in an input, or when a modal/listbox/menu is open.
- **Movie detail** (`movie/movie-subtitle-drawer.svelte`) includes a back button, poster, metadata, IMDb/TMDb links, labeled actions (`搜索字幕`, `上传字幕`, `播放预览`, `规范化文件名`), and a `SubtitleTrackCard` list. Use two action columns on narrow screens.
- Both track lists use `trackListClassName` from `subtitle-track-card.svelte`. Keep preview and replace visible. Show other actions in the overflow menu below `34rem` of **track container width**, inline from `34rem`, and alongside file metadata from `60rem`. The shared grid keeps common actions aligned when only some tracks support conversion.
- **TV detail** (`tv/tv-subtitle-drawer.svelte` + `tv/tv-subtitle-management-panel.svelte` + `tv/batch/`):
  - The season bar shows a plain label for a single season. For multiple seasons use `<Select>` below `xl` and above six seasons, with pills for two to six seasons at `xl+`. Keep `单集管理 / 整季匹配` visible. Below `md`, move `规范化文件名` and `批量删除` to the header’s `整季操作` menu.
  - **Single-episode mode**: Use tabs below `700px` of measured workspace width. At `700px` and above, show two columns with a `surface-panel` episode rail (`w-60 lg:w-[296px] xl:w-[324px]`, Sonarr completeness badge at top) and embedded `SubtitleDetailsPanel` on the right.
  - **Season-batch mode**: Full-workspace `TvSeasonBatchUploadWorkspace` with sticky bottom action bar (no modal wrapper).

## Overview & Settings

- **Overview** (`dashboard/dashboard-panel.svelte`): Aligned to `max-w-6xl` with `overflow-y-auto [scrollbar-gutter:stable]`; opens with a unified index panel containing the scanner status line (show the last failure instead of idle when applicable), `扫描媒体库` CTA, and a 4-column hairline-ruled tabular figure strip (`2x2` on mobile, `1x4` on `sm+`), followed by inline directory warnings (when present) and an embedded paginated operation ledger (`PagerView variant="inline"`).
- **Settings** (`settings/settings-panel.svelte`): Aligned to `max-w-6xl` with `overflow-y-auto [scrollbar-gutter:stable]`; desktop left sticky category nav (`224px`) + right content column (`max-w-3xl`), collapsing to a six-column tab row on tablets and two rows of three on phones. Six categories:
  1. `general` — Appearance (Language, Theme) & System (Database, Version, Sign out when auth is enabled)
  2. `scan` — Automatic library scan
  3. `providers` — SubHD & ASSRT
  4. `integrations` — Jellyfin & Sonarr
  5. `conversion` — SRT → ASS template & default encoding
  6. `mcp` — Streamable MCP toggle & client config

## Empty & settings rows

- **`EmptyPanel`** (`shared/empty-panel.svelte`) — centered muted empty state; `padded` caps the minimum height at `45dvh`. Pass `onClearSearch` for an empty filtered library.
- **`SettingsActionRow`** (`shared/settings-action-row.svelte`) — label + trailing controls (`px-3 py-1.5 sm:px-4 lg:py-3.5`); pass `bare` inside a divided `surface-panel`.

## Checklist (new UI)

1. Use `size="sm"` / `size="icon-sm"` props instead of raw `h-9` classes.
2. Prefer tonal surface contrast and whitespace over extra divider lines; use `--border` (translucent hairline) sparingly.
3. Align full-page workspace views to `mx-auto w-full max-w-6xl` with `px-3 sm:px-4` compact gutters and `px-6` on desktop. Apply `[scrollbar-gutter:stable]` on scrollable pages with dynamic content height.
4. Compose `LibraryListShell` for any media poster wall; do not fork toolbar or floating pager.
5. Use `DialogContent size="sm|md|lg|xl"` + `DialogTitleWithHelp` for modal dialogs (`frontend-dialogs.md`).
6. Use `EmptyPanel` for empty states where the pattern fits.

## Related

- `DESIGN.md` — locked Hallmark design system & OKLCH tokens
- `docs/frontend-style-guide.md` — visual language, color tokens, typography
- `docs/frontend-dialogs.md` — modal sizes, footer, help tips
- `docs/frontend-state.md` — request lifecycle, caching, Svelte reactive state rules
- `frontend/src/tokens.css`, `frontend/src/base.css`, `frontend/src/app.css` — theme tokens, base rules, and utilities
