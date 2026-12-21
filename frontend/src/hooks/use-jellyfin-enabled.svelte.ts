import {
  ensureJellyfinEnabledLoaded,
  getJellyfinEnabledState,
  setJellyfinSubscriberCount,
  subscribeJellyfinEnabled
} from "./use-jellyfin-enabled.ts";

/**
 * Shared Jellyfin enabled flag for gating video play-preview.
 * Module-level cache: one successful config fetch per session; failures leave
 * loaded=false and retry while subscribers remain.
 */
let activeSubscribers = 0;

export function useJellyfinEnabled() {
  let enabled = $state(getJellyfinEnabledState().enabled);
  let loaded = $state(getJellyfinEnabledState().loaded);

  $effect(() => {
    const sync = () => {
      const next = getJellyfinEnabledState();
      enabled = next.enabled;
      loaded = next.loaded;
    };
    sync();
    const unsubscribe = subscribeJellyfinEnabled(sync);
    activeSubscribers += 1;
    setJellyfinSubscriberCount(activeSubscribers);
    void ensureJellyfinEnabledLoaded();
    return () => {
      unsubscribe();
      activeSubscribers = Math.max(0, activeSubscribers - 1);
      setJellyfinSubscriberCount(activeSubscribers);
    };
  });

  return {
    get enabled() {
      return enabled;
    },
    get loaded() {
      return loaded;
    }
  };
}

export {
  getJellyfinEnabledState,
  invalidateJellyfinEnabled,
  setJellyfinEnabledCache
} from "./use-jellyfin-enabled.ts";
