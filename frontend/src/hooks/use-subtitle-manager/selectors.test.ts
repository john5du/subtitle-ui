import { describe, expect, test } from "bun:test";

import type { TvSeriesSummary, Video } from "@/lib/types";
import {
  buildTvSeasonOptions,
  filterTvVideosBySeason,
  selectMovieVideos,
  selectTvSeriesVideos,
  selectVideo,
  shouldShowTvScanPrompt
} from "./selectors";

function video(id: string, fileName: string, title = ""): Video {
  return {
    id,
    fileName,
    title,
    subtitles: [],
    mediaType: "tv",
    path: `/tv/Show/${fileName}`
  } as unknown as Video;
}

function series(path: string): TvSeriesSummary {
  return { key: path, path, title: "Show" } as TvSeriesSummary;
}

const t = ((key: string, values?: Record<string, unknown>) =>
  values?.season ? `${key}:${values.season}` : key) as Parameters<typeof buildTvSeasonOptions>[1];

describe("selector helpers", () => {
  test("movie videos fall back to a shared empty array", () => {
    expect(selectMovieVideos(null)).toBe(selectMovieVideos(undefined));
  });

  test("tv series videos stay on the shared empty reference until the series is actually loaded", () => {
    const episodes = [video("e1", "Show.S01E01.mkv")];
    const missing = selectTvSeriesVideos("/tv/Show", "/tv/Show", episodes, "", "");
    const otherSeries = selectTvSeriesVideos("/tv/Other", "/tv/Other", episodes, "/tv/Show", "/tv/Show");
    expect(missing).toEqual([]);
    expect(otherSeries).toBe(missing);
  });

  test("tv series videos sort a copy of the loaded episodes", () => {
    const later = video("e2", "Show.S01E02.mkv");
    const earlier = video("e1", "Show.S01E01.mkv");
    const input = [later, earlier];
    const result = selectTvSeriesVideos("/tv/Show", "/tv/Show", input, "/tv/Show", "/tv/Show");
    expect(result.map((item) => item.id)).toEqual(["e1", "e2"]);
    expect(input.map((item) => item.id)).toEqual(["e2", "e1"]);
  });

  test("unidentified episodes have a separate group, distinct from specials", () => {
    const raw = video("raw", "episode.mkv");
    expect(buildTvSeasonOptions([raw], t).map((item) => item.value)).toEqual(["unknown"]);
    const items = [
      raw,
      { ...video("special", "S02E01.mkv"), season: 0, episode: 3 },
      { ...video("first", "02.mkv"), directory: "/tv/Show/Season 1" },
      { ...video("second", "第03集.mkv"), directory: "/tv/Show/Season 2" }
    ];
    const options = buildTvSeasonOptions(items, t);
    expect(options.map((item) => item.value)).toEqual(["unknown", "s00", "s01", "s02"]);
    for (const [index, option] of options.entries()) {
      expect(filterTvVideosBySeason(items, options, option.value)).toEqual([items[index]]);
    }
  });

  test("season filtering falls back to the latest season and keeps the input reference when no seasons exist", () => {
    const episodes = [
      video("s0e1", "Show.S00E01.mkv"),
      video("s1e1", "Show.S01E01.mkv"),
      video("s2e1", "Show.S02E01.mkv")
    ];
    expect(filterTvVideosBySeason(episodes, [], "s01")).toBe(episodes);
    const seasons = buildTvSeasonOptions(episodes, t);
    expect(filterTvVideosBySeason(episodes, seasons, "s00").map((item) => item.id)).toEqual(["s0e1"]);
    expect(filterTvVideosBySeason(episodes, seasons, "s01").map((item) => item.id)).toEqual(["s1e1"]);
    expect(filterTvVideosBySeason(episodes, seasons, "missing").map((item) => item.id)).toEqual(["s2e1"]);
  });

  test("video selection returns the matching video or null", () => {
    const episodes = [video("e1", "Show.S01E01.mkv")];
    expect(selectVideo(episodes, "e1")).toBe(episodes[0]);
    expect(selectVideo(episodes, "missing")).toBeNull();
  });

  test("scan prompt only shows when series, scan and directory scan are all empty", () => {
    expect(shouldShowTvScanPrompt([], undefined, "")).toBe(true);
    expect(shouldShowTvScanPrompt([], "2026-01-01T00:00:00Z", "")).toBe(false);
    expect(shouldShowTvScanPrompt([], undefined, "2026-01-01T00:00:00Z")).toBe(false);
    expect(shouldShowTvScanPrompt([series("/tv/Show")], undefined, "")).toBe(false);
  });
});
