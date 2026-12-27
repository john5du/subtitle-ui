# Design: Subtitle UI

The locked system. Every Hallmark run reads this first and screens share it. Change it on purpose; this file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: app screen (fused desktop top bar + mobile bottom tab bar; 2:3 poster vault, ruled overview ledger, full-workspace detail views)
- Theme: brand (vibe: "monochrome cinema graphite, crisp light paper, Geist")
- Modes: light + dark (`system` follows OS; synced via `.dark` and `data-mode`)
- Axes: dark/grotesk-sans/neutral · posture: restrained

## Tokens
`frontend/src/tokens.css` is the source of truth. The core roles:
```css
:root {
  --color-paper: oklch(97.2% 0.003 264);  --color-paper-2: oklch(99.2% 0.002 264);  --color-paper-3: oklch(95.4% 0.004 264);  --color-sidebar: oklch(94.2% 0.003 264);
  --color-ink: oklch(19.2% 0.005 264);  --color-ink-2: oklch(30.0% 0.006 264);  --color-muted: oklch(46.8% 0.010 264);  --color-rule: oklch(89.5% 0.005 264);
  --color-accent: oklch(21.0% 0.006 264);  --color-accent-ink: oklch(99.2% 0.002 264);  --color-focus: oklch(21.0% 0.006 264);
  --font-display: "Geist", "PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif;
  --font-body: "Geist", "PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif;
  --font-outlier: "Geist Mono", ui-monospace, SFMono-Regular, monospace;
  --radius-card: 12px;  --radius-pill: 999px;  --rule-hair: 1px;  --shadow-card: 0 8px 24px oklch(16% 0.005 264 / 0.10);
}
:root.dark, [data-mode="dark"] {
  --color-paper: oklch(14.8% 0.004 264);  --color-paper-2: oklch(19.2% 0.005 264);  --color-paper-3: oklch(23.2% 0.006 264);  --color-sidebar: oklch(12.5% 0.004 264);
  --color-ink: oklch(96.7% 0.003 264);  --color-ink-2: oklch(87.0% 0.005 264);  --color-muted: oklch(71.2% 0.008 264);  --color-rule: oklch(27.5% 0.006 264);
  --color-accent: oklch(96.7% 0.003 264);  --color-accent-ink: oklch(14.2% 0.005 264);  --color-focus: oklch(96.7% 0.003 264);
  --shadow-card: 0 12px 32px oklch(6% 0.004 264 / 0.50);
}
```
Semantic status hues (`--color-success`, `--color-warning`, `--color-error`, `--color-info`), spacing, fixed 1.2 app type scale, easings, durations, and z-layers live in `frontend/src/tokens.css`.

## Controls
- Primary: solid `--color-accent` fill with `--color-accent-ink` · `--radius-pill` · `36px` toolbar / `36px` default (`40px` at `lg+`). Touch targets: `36px` minimum for controls, `40px` for menu options, `44px` for bottom navigation.
- Secondary: `1px` `--color-input-edge` outline or quiet ghost · `--radius-pill` · same height
- Inputs & selects: `1px` `--color-input-edge` border · `8px` radius (`rounded-lg`) · inset instant `:focus-visible` ring (never fades)
- Badges: `--radius-pill`, sentence/natural case (never small uppercase), solid high-contrast poster corner chips (no backdrop blur)

## Motion
- Character: calm state-only feedback (`120ms` micro, `220ms` base, exponential ease-out); `transform` and `opacity` only, single `-2px` container lift on poster hover, no ambient loops or pulsing dots; under `prefers-reduced-motion: reduce` all motion ends immediately.

## Exports
- Source tokens & base layer: `frontend/src/tokens.css`, `frontend/src/base.css`, `frontend/src/app.css`
- Tailwind mapping: `frontend/tailwind.config.ts`
- Component & dialog contracts: [`docs/frontend-ui.md`](./docs/frontend-ui.md), [`docs/frontend-dialogs.md`](./docs/frontend-dialogs.md), [`docs/frontend-style-guide.md`](./docs/frontend-style-guide.md)
