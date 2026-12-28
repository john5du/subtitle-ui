import { isRecord, requestPayload } from "@/lib/subtitle-manager/api-client";
import { normalizePlayback } from "@/lib/subtitle-manager/normalizers";
import type { Video } from "@/lib/types";
import type { SubtitleManagerSetters } from "./types";

// The list has already rendered. Only patch badges, preserving any subtitle
// edits made while Jellyfin was loading. A newer list owns its own refresh.
export function createPlaybackRefresh(setVideos: SubtitleManagerSetters["setMovieVideos"]) {
  let current: AbortController | undefined;

  function cancel() {
    current?.abort();
    current = undefined;
  }

  async function refresh(videos: Video[]) {
    cancel();
    const pending = videos.filter((video) => video.playbackPending);
    if (!pending.length) return;
    const controller = new AbortController();
    current = controller;
    try {
      for (let start = 0; start < pending.length; start += 200) {
        const videoIds = pending.slice(start, start + 200).map((video) => video.id);
        const badges = await requestPayload<unknown>("/api/videos/playback", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoIds })
        });
        if (controller.signal.aborted || !isRecord(badges)) return;
        setVideos((items) => items.map((item) => Object.hasOwn(badges, item.id)
          ? { ...item, playbackPending: false, playback: normalizePlayback(badges[item.id]) }
          : item));
      }
    } catch {
      // A failed refresh leaves any cached badges visible.
    } finally {
      if (current === controller) current = undefined;
    }
  }

  return { refresh, cancel };
}
