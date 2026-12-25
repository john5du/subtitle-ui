import { describe, expect, test } from "bun:test";

import {
  sameDisplayText,
  secondaryProviderVersion,
  shouldShowSecondaryFileName
} from "./media-metadata";

describe("sameDisplayText", () => {
  test("compares trimmed strings case-insensitively", () => {
    expect(sameDisplayText("  Pilot ", "pilot")).toBe(true);
    expect(sameDisplayText("Pilot", "Episode 1")).toBe(false);
    expect(sameDisplayText("", undefined)).toBe(true);
  });
});

describe("shouldShowSecondaryFileName", () => {
  test("shows filename when heading title differs from filename and stem", () => {
    expect(shouldShowSecondaryFileName("Winter Is Coming", "GoT.S01E01.1080p.mkv")).toBe(true);
    expect(shouldShowSecondaryFileName("第 1 集", "Show.S01E01.mkv")).toBe(true);
  });

  test("hides filename when heading falls back to filename or matches filename/stem", () => {
    expect(shouldShowSecondaryFileName("", "Show.S01E01.mkv")).toBe(false);
    expect(shouldShowSecondaryFileName("Show.S01E01.mkv", "Show.S01E01.mkv")).toBe(false);
    expect(shouldShowSecondaryFileName("show.s01e01.mkv", "Show.S01E01.mkv")).toBe(false);
    expect(shouldShowSecondaryFileName("Show.S01E01.1080p", "Show.S01E01.1080p.mkv")).toBe(false);
    expect(shouldShowSecondaryFileName("Pilot", "")).toBe(false);
  });
});

describe("secondaryProviderVersion", () => {
  test("returns version only when distinct from displayed primary label", () => {
    expect(secondaryProviderVersion("星际穿越", "Interstellar.2014.2160p.BluRay", "1")).toBe(
      "Interstellar.2014.2160p.BluRay"
    );
    expect(secondaryProviderVersion("", "Interstellar.2014.2160p.BluRay", "1")).toBe("");
    expect(secondaryProviderVersion("Interstellar.2014.2160p.BluRay", "interstellar.2014.2160p.bluray", "1")).toBe("");
    expect(secondaryProviderVersion("星际穿越", "", "1")).toBe("");
  });
});
