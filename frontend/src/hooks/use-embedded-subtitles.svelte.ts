import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";
import type { EmbeddedSubtitleList, EmbeddedSubtitleTrack } from "@/lib/types";

export type EmbeddedSubtitlesStatus = "idle" | "loading" | "ready" | "hidden" | "unavailable" | "error";

export interface EmbeddedSubtitlesResult {
  readonly status: EmbeddedSubtitlesStatus;
  readonly tracks: EmbeddedSubtitleTrack[];
  readonly message: string;
}

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { at: number; tracks: EmbeddedSubtitleTrack[] }>();
const hiddenCache = new Map<string, number>();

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

/** Lazy-load embedded (muxed) subtitle tracks via Jellyfin when enabled. */
export function useEmbeddedSubtitles(videoId: string | undefined, jellyfinEnabled: boolean): EmbeddedSubtitlesResult {
  let status = $state<EmbeddedSubtitlesStatus>("idle");
  let tracks = $state<EmbeddedSubtitleTrack[]>([]);
  let message = $state("");

  $effect(() => {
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
      return;
    }

    const controller = new AbortController();
    status = "loading";
    message = "";
    tracks = [];

    void (async () => {
      try {
        const payload = await requestPayload<EmbeddedSubtitleList>(
          `/api/videos/${encodeURIComponent(videoId)}/subtitles/embedded`,
          { method: "GET", cache: "no-store", signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        const nextTracks = Array.isArray(payload?.tracks) ? payload.tracks : [];
        cache.set(videoId, { at: Date.now(), tracks: nextTracks });
        hiddenCache.delete(videoId);
        tracks = nextTracks;
        status = "ready";
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        if (err instanceof ApiRequestError && err.status === 404) {
          hiddenCache.set(videoId, Date.now());
          status = "hidden";
          return;
        }
        if (err instanceof ApiRequestError && err.status === 503) {
          status = "unavailable";
          return;
        }
        message = err instanceof Error ? err.message : String(err);
        status = "error";
      }
    })();

    return () => {
      controller.abort();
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
