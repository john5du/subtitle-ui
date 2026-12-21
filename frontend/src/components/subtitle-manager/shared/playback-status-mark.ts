import type { VideoPlayback } from "@/lib/types";

export type PlaybackStatus = "played" | "inProgress";

export function playbackStatus(playback?: VideoPlayback | null): PlaybackStatus | null {
  if (!playback) {
    return null;
  }
  if (playback.played) {
    return "played";
  }
  if (playback.inProgress) {
    return "inProgress";
  }
  return null;
}
