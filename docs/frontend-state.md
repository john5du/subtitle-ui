# Frontend state and loading

The frontend is Svelte 5 (runes) + Vite. Reactive stores live in `.svelte.ts`
modules; pure logic and tests stay in plain `.ts`.

## Request lifecycle

The subtitle manager's movie list, TV series list, episode list, and logs use
`createLatestLoad` in `frontend/src/hooks/use-subtitle-manager/latest-load.ts`.
Each channel owns its pending request and cache identity; these are plain
module/controller state, not component state.

- Cancel an obsolete request **before** returning a cached result.
- Deduplicate ordinary requests with the same key. A forced refresh replaces even
  a matching in-flight request and invalidates the cached result.
- Check cancellation after reading the response, before committing it. Some
  transports may still finish reading a response after cancellation.
- Clean up pending requests by controller identity, not by key: two generations
  can use the same key.
- Loaders return `LoadResult<T>` (`success`, `failed`, or `cancelled`). Only a
  successful result may trigger a refresh-success notification or mark a tab loaded.
  Errors are reported by the loader; cancellation is silent.
- Suspend log reads for the full duration of log deletion. On failure, retain the
  last displayed logs and permit retries. On success, clear them.
- Cancel all load channels when the manager unmounts. Effect cleanup must also
  work with the component lifecycle.

`controller-load.test.ts` exercises real loaders and the state reducer with
controlled responses, including responses deliberately delivered after abort.

## Svelte state

The reducer (`state.ts`) still owns UI data shape. `SubtitleManagerStore`
(`store.svelte.ts`) wraps it in a deep `$state` proxy: every setter dispatches an
action, runs the reducer against the current state (`untrack`ed so effects that
call setters do not self-invalidate), and assigns only changed top-level fields
onto the proxy.

Controllers (`controller-*.ts`, `load-*.ts`) stay framework-agnostic and read the
latest state through `getState()` / `runtime.state`. Reactive effects live in
`setupSubtitleManagerEffects` and run once during component initialisation.

Prefer deriving values directly from inputs (`$derived` or selector functions).
Keep actual network subscriptions, DOM observers, and browser storage hydration
in `$effect` with cleanup. Do not mirror derived values into state.

## i18n / theme / toast

- `@/lib/i18n` exposes a singleton reactive store (`useI18n()`); always read
  `i18n.t(...)` / `i18n.locale` so templates stay reactive.
- `@/lib/theme` exposes a singleton reactive theme store (`useTheme()`).
- Toasts remain module-level `emitToast()` events consumed by
  `components/ui/toast-viewport.svelte`.
