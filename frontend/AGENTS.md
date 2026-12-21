# Frontend (Svelte 5 + Vite)

- Stack: Svelte 5 (runes only), Vite, TypeScript, Tailwind CSS 4, bits-ui, `@lucide/svelte`.
- Build: `bun run build` → `./out` (served by the Go binary as `UI_DIST`). Dev: `bun run dev` on `:3300` (API auto-points at `http://localhost:9307`, override with `VITE_API_BASE`).
- Checks: `bun run typecheck` (`svelte-check`), `bun run lint` (ESLint + eslint-plugin-svelte), `bun test` (pure logic/controller tests).
- State: framework-agnostic reducers/controllers under `src/hooks/use-subtitle-manager/*.ts`; the reactive wrapper is `store.svelte.ts` (deep `$state` proxy, setters dispatch reducer actions inside `untrack`). Effects live in `setupSubtitleManagerEffects`.
- i18n/theme: singleton reactive stores in `src/lib/i18n` and `src/lib/theme`; use `const i18n = useI18n(); i18n.t(...)`, `const theme = useTheme(); theme.theme`. Do not destructure reactive fields.
- UI primitives: `src/components/ui/*.svelte` wrapped by `.ts` barrels (bits-ui for dialog/alert-dialog/select/tabs; custom Switch). `Select` requires `items` on the root and `label` on every `SelectItem`.
- Shared components: `src/components/subtitle-manager/shared/*.svelte`; named-slot equivalents are Svelte snippets (`{#snippet sortControl()}...{/snippet}` passed inside the component tag).
- Use `<img>` (no next/image), plain `<a>` (no next/link), and lowercase DOM event props (`onclick`, `oninput`, `onkeydown`). Avoid `"use client"`.
- UI/dialog layout contracts remain in the repo root `docs/frontend-ui.md`, `docs/frontend-dialogs.md`, `docs/frontend-state.md`.
