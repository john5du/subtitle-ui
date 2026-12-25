import { describe, expect, test } from "bun:test";

import type { Video } from "@/lib/types";
import { filterVideosForSeason, parseSeasonNumber, scoreSeasonPackResult } from "./season-query";

describe("parseSeasonNumber", () => {
  test("parses season tokens", () => {
    expect(parseSeasonNumber("S00")).toBe(0);
    expect(parseSeasonNumber("S01")).toBe(1);
    expect(parseSeasonNumber("Season 12")).toBe(12);
    expect(parseSeasonNumber("")).toBe(-1);
    expect(parseSeasonNumber(undefined)).toBe(-1);
  });
});

describe("filterVideosForSeason", () => {
  test("filters season 0 (specials) instead of returning all seasons", () => {
    const videos = [
      { id: "s0e1", fileName: "Show.S00E01.mkv", title: "" },
      { id: "s1e1", fileName: "Show.S01E01.mkv", title: "" }
    ] as Video[];
    expect(filterVideosForSeason(videos, 0).map((video) => video.id)).toEqual(["s0e1"]);
    expect(filterVideosForSeason(videos, 1).map((video) => video.id)).toEqual(["s1e1"]);
    expect(filterVideosForSeason(videos, -1).map((video) => video.id)).toEqual(["s0e1", "s1e1"]);
  });
});

describe("scoreSeasonPackResult", () => {
  test("prefers installable season packs", () => {
    const pack = {
      sid: "1",
      title: "Show S01 合集",
      version: "简英双语",
      format: "zip",
      langs: ["简体", "英语"],
      installable: true
    };
    const mono = {
      sid: "2",
      title: "Show S01E01",
      version: "",
      format: "sup",
      langs: [],
      installable: true
    };
    const blocked = { ...pack, sid: "3", installable: false };
    expect(scoreSeasonPackResult(pack, 1)).toBeGreaterThan(scoreSeasonPackResult(mono, 1));
    expect(scoreSeasonPackResult(blocked, 1)).toBeLessThan(0);
  });
});

describe("scoreSeasonPackResult pack candidates", () => {
  test("prefers multi-file candidates from search-based providers", () => {
    const base = {
      sid: "1",
      title: "Show S01",
      version: "",
      format: "srt",
      langs: [],
      installable: true
    };
    const candidate = { ...base, sid: "2", packCandidate: true, fileCount: 12 };
    const single = { ...base, sid: "3", fileCount: 1 };
    expect(scoreSeasonPackResult(candidate, 1)).toBeGreaterThan(scoreSeasonPackResult(single, 1));
    expect(scoreSeasonPackResult(single, 1)).toBe(scoreSeasonPackResult(base, 1));
  });
});
