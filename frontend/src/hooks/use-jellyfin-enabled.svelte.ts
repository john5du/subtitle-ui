import {
  ensureJellyfinEnabledLoaded,
  getJellyfinEnabledState,
  subscribeJellyfinEnabled
} from "./use-jellyfin-enabled.ts";

/**
 * Shared Jellyfin enabled flag for gating video play-preview.
 * Module-level cache: one successful config fetch per session; failures leave
 * loaded=false and retry while subscribers remain.
 */
export function useJellyfinEnabled() {
  let snapshot = $state.raw(getJellyfinEnabledState());

  $effect(() => {
    const sync = () => {
      snapshot = getJellyfinEnabledState();
    };
    sync();
    const unsubscribe = subscribeJellyfinEnabled(sync);
    void ensureJellyfinEnabledLoaded();
    return unsubscribe;
  });

  return {
    get enabled() {
      return snapshot.loaded && snapshot.enabled;
    }
  };
}
