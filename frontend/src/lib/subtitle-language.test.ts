import { describe, expect, test } from "bun:test";

import { formatSubtitleLanguageLabel } from "./subtitle-language";

describe("formatSubtitleLanguageLabel", () => {
  test("normalizes common mono tags", () => {
    expect(formatSubtitleLanguageLabel("chs")).toBe("zh");
    expect(formatSubtitleLanguageLabel("cht")).toBe("zh-hant");
    expect(formatSubtitleLanguageLabel("eng")).toBe("en");
  });

  test("keeps bilingual labels lowercase", () => {
    expect(formatSubtitleLanguageLabel("ZH&EN")).toBe("zh&en");
  });
});
