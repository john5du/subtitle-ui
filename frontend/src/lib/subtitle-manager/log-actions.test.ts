import { describe, expect, test } from "bun:test";

import type { TranslateFn } from "@/lib/i18n";
import { formatLogAction, logActionMessageKey } from "./log-actions";

const identityTranslate: TranslateFn = (key) => key;

describe("log action labels", () => {
  test("maps known action keys to message keys", () => {
    expect(logActionMessageKey("scan")).toBe("logs.action.scan");
    expect(logActionMessageKey("download_replace")).toBe("logs.action.downloadReplace");
    expect(logActionMessageKey(" config_subhd ")).toBe("logs.action.configSubhd");
    expect(formatLogAction("upload", identityTranslate)).toBe("logs.action.upload");
  });

  test("falls back to the raw action when unknown", () => {
    expect(logActionMessageKey("future_action")).toBeUndefined();
    expect(formatLogAction("future_action", identityTranslate)).toBe("future_action");
    expect(formatLogAction("", identityTranslate)).toBe("");
  });
});
