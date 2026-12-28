import { afterEach, describe, expect, test } from "bun:test";

import {
  getJellyfinEnabledState,
  invalidateJellyfinEnabled,
  setJellyfinEnabledCache,
  subscribeJellyfinEnabled
} from "./use-jellyfin-enabled";

describe("jellyfin enabled cache", () => {
  afterEach(() => {
    invalidateJellyfinEnabled();
  });

  test("setJellyfinEnabledCache marks loaded and stores enabled", () => {
    setJellyfinEnabledCache(true);
    expect(getJellyfinEnabledState()).toEqual({ enabled: true, loaded: true });

    setJellyfinEnabledCache(false);
    expect(getJellyfinEnabledState()).toEqual({ enabled: false, loaded: true });
  });

  test("only active subscribers receive changes to the shared flag", () => {
    const first: boolean[] = [];
    const second: boolean[] = [];
    const unsubscribeFirst = subscribeJellyfinEnabled(() => first.push(getJellyfinEnabledState().enabled));
    const unsubscribeSecond = subscribeJellyfinEnabled(() => second.push(getJellyfinEnabledState().enabled));
    try {
      setJellyfinEnabledCache(true);
      setJellyfinEnabledCache(true);
      unsubscribeFirst();
      setJellyfinEnabledCache(false);
      expect(first).toEqual([true]);
      expect(second).toEqual([true, false]);
    } finally {
      unsubscribeFirst();
      unsubscribeSecond();
    }
  });

  test("invalidateJellyfinEnabled clears loaded flag so fetch can retry", () => {
    setJellyfinEnabledCache(true);
    invalidateJellyfinEnabled();
    expect(getJellyfinEnabledState()).toEqual({ enabled: false, loaded: false });
  });
});
