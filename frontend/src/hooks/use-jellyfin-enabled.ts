import { requestPayload } from "@/lib/subtitle-manager/api-client";
import type { JellyfinConfig } from "@/lib/types";

type Snapshot = {
  enabled: boolean;
  loaded: boolean;
};

const RETRY_MS = 5_000;

let snapshot: Snapshot = { enabled: false, loaded: false };
let inflight: Promise<boolean> | null = null;
let generation = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let subscribers = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setSnapshot(next: Snapshot) {
  if (snapshot.enabled === next.enabled && snapshot.loaded === next.loaded) return;
  snapshot = next;
  emit();
}

function clearRetryTimer() {
  if (retryTimer != null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleRetry() {
  if (retryTimer != null || typeof window === "undefined") return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (!snapshot.loaded && subscribers > 0) void ensureJellyfinEnabledLoaded();
  }, RETRY_MS);
}

export function subscribeJellyfinEnabled(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function ensureJellyfinEnabledLoaded(): Promise<boolean> {
  if (snapshot.loaded) return Promise.resolve(snapshot.enabled);
  if (inflight) return inflight;
  const gen = generation;
  inflight = requestPayload<JellyfinConfig>("/api/config/jellyfin")
    .then((cfg) => {
      if (gen !== generation) return snapshot.enabled;
      clearRetryTimer();
      setSnapshot({ enabled: Boolean(cfg.enabled), loaded: true });
      inflight = null;
      return snapshot.enabled;
    })
    .catch(() => {
      if (gen !== generation) return snapshot.enabled;
      setSnapshot({ enabled: false, loaded: false });
      inflight = null;
      if (subscribers > 0) scheduleRetry();
      return false;
    });
  return inflight;
}

export function setJellyfinSubscriberCount(count: number) {
  subscribers = Math.max(0, count);
}

/** Current shared snapshot (tests / debug). */
export function getJellyfinEnabledState(): Snapshot {
  return snapshot;
}

/** Update shared gate after settings save (avoids stale play-preview button). */
export function setJellyfinEnabledCache(enabled: boolean) {
  generation += 1;
  inflight = null;
  clearRetryTimer();
  setSnapshot({ enabled: Boolean(enabled), loaded: true });
}

/** Drop cached flag so the next consumer re-fetches. */
export function invalidateJellyfinEnabled() {
  generation += 1;
  inflight = null;
  clearRetryTimer();
  setSnapshot({ enabled: false, loaded: false });
}
