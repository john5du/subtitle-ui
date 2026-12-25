import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";
import type { EmbeddedSubtitleList, EmbeddedSubtitleTrack } from "@/lib/types";

export type EmbeddedSubtitlesStatus = "idle" | "loading" | "ready" | "hidden" | "unavailable" | "error";

export interface EmbeddedSubtitlesResult {
  readonly status: EmbeddedSubtitlesStatus;
  readonly tracks: EmbeddedSubtitleTrack[];
  readonly message: string;
}

type EmbeddedFetchOutcome =
  | { status: "ready"; tracks: EmbeddedSubtitleTrack[] }
  | { status: "hidden" }
  | { status: "unavailable" }
  | { status: "error"; message: string };

interface InFlightRequest {
  controller: AbortController;
  subscribers: number;
  promise: Promise<EmbeddedFetchOutcome>;
}

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { at: number; tracks: EmbeddedSubtitleTrack[] }>();
const hiddenCache = new Map<string, number>();
const inFlight = new Map<string, InFlightRequest>();

function readCache(videoId: string): EmbeddedSubtitleTrack[] | null {
  const hit = cache.get(videoId);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(videoId);
    return null;
  }
  return hit.tracks;
}

function isHiddenCached(videoId: string): boolean {
  const at = hiddenCache.get(videoId);
  if (at == null) return false;
  if (Date.now() - at > CACHE_TTL_MS) {
    hiddenCache.delete(videoId);
    return false;
  }
  return true;
}

function acquireEmbeddedRequest(videoId: string): {
  promise: Promise<EmbeddedFetchOutcome>;
  release: () => void;
} {
  let entry = inFlight.get(videoId);
  if (!entry) {
    const controller = new AbortController();
    const created: InFlightRequest = {
      controller,
      subscribers: 0,
      promise: (async (): Promise<EmbeddedFetchOutcome> => {
        try {
          const payload = await requestPayload<EmbeddedSubtitleList>(
            `/api/videos/${encodeURIComponent(videoId)}/subtitles/embedded`,
            { method: "GET", cache: "no-store", signal: controller.signal }
          );
          if (controller.signal.aborted) {
            return { status: "hidden" };
          }
          const nextTracks = Array.isArray(payload?.tracks) ? payload.tracks : [];
          cache.set(videoId, { at: Date.now(), tracks: nextTracks });
          hiddenCache.delete(videoId);
          return { status: "ready", tracks: nextTracks };
        } catch (err) {
          if (controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) {
            return { status: "hidden" };
          }
          if (err instanceof ApiRequestError && err.status === 404) {
            hiddenCache.set(videoId, Date.now());
            return { status: "hidden" };
          }
          if (err instanceof ApiRequestError && err.status === 503) {
            return { status: "unavailable" };
          }
          return { status: "error", message: err instanceof Error ? err.message : String(err) };
        } finally {
          if (inFlight.get(videoId)?.controller === controller) {
            inFlight.delete(videoId);
          }
        }
      })()
    };
    inFlight.set(videoId, created);
    entry = created;
  }

  const activeEntry = entry;
  activeEntry.subscribers += 1;
  let released = false;
  return {
    promise: activeEntry.promise,
    release: () => {
      if (released) return;
      released = true;
      activeEntry.subscribers = Math.max(0, activeEntry.subscribers - 1);
      if (activeEntry.subscribers === 0 && inFlight.get(videoId) === activeEntry) {
        inFlight.delete(videoId);
        activeEntry.controller.abort();
      }
    }
  };
}

/** Lazy-load embedded (muxed) subtitle tracks via Jellyfin when enabled. */
export function useEmbeddedSubtitles(
  getVideoId: () => string | undefined,
  getJellyfinEnabled: () => boolean
): EmbeddedSubtitlesResult {
  let status = $state<EmbeddedSubtitlesStatus>("idle");
  let tracks = $state<EmbeddedSubtitleTrack[]>([]);
  let message = $state("");

  $effect(() => {
    const videoId = getVideoId();
    const jellyfinEnabled = getJellyfinEnabled();
    if (!videoId || !jellyfinEnabled) {
      status = "idle";
      tracks = [];
      message = "";
      return;
    }

    const cached = readCache(videoId);
    if (cached) {
      status = "ready";
      tracks = cached;
      message = "";
      return;
    }
    if (isHiddenCached(videoId)) {
      status = "hidden";
      tracks = [];
      message = "";
      return;
    }

    let cancelled = false;
    status = "loading";
    message = "";
    tracks = [];

    const request = acquireEmbeddedRequest(videoId);
    void request.promise.then((outcome) => {
      if (cancelled) return;
      if (outcome.status === "ready") {
        tracks = outcome.tracks;
        message = "";
        status = "ready";
      } else if (outcome.status === "error") {
        tracks = [];
        message = outcome.message;
        status = "error";
      } else {
        tracks = [];
        message = "";
        status = outcome.status;
      }
    });

    return () => {
      cancelled = true;
      request.release();
    };
  });

  return {
    get status() {
      return status;
    },
    get tracks() {
      return tracks;
    },
    get message() {
      return message;
    }
  };
}
