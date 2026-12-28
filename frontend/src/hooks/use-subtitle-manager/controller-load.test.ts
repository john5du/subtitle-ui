import { afterEach, describe, expect, spyOn, test } from "bun:test";
import type { TranslateFn } from "@/lib/i18n";
import type { ActiveTab, Subtitle, Video } from "@/lib/types";
import { createLoadActions } from "./controller-load";
import { createControllerRuntime } from "./controller-runtime";
import { createWorkspaceActions } from "./controller-workspace";
import { createSubtitleActions } from "./controller-subtitles";
import { createInitialState, createStateSetters, reducer } from "./state";
import type { SubtitleManagerSelectors, SubtitleManagerStateApi } from "./types";

function harness() {
  let state = createInitialState();
  const setters = createStateSetters((action) => { state = reducer(state, action); });
  const stateApi: SubtitleManagerStateApi = {
    get state() { return state; },
    getState: () => state,
    setters,
    refs: {
      pendingUploadsRef: { current: 0 },
      pendingLoadChannelsRef: { current: { movieList: 0, tvSeriesList: 0, tvEpisodes: 0, logs: 0 } },
      logsDialogOpenRef: { current: false }
    }
  };
  const selectors = (): SubtitleManagerSelectors => ({
    movieVideos: state.movieVideos, moviePager: state.moviePager, tvPager: state.tvSeriesPager,
    tvRootPath: "/tv", selectedTvSeries: null, selectedTvSeriesVideos: state.tvEpisodes,
    tvSeasonOptions: [], sortedTvVideos: state.tvEpisodes, selectedMovie: null, selectedTvVideo: null,
    showTvScanPrompt: false
  });
  const runtime = createControllerRuntime({ stateApi, getState: () => state, getSelectors: selectors, getT: () => ((key) => key) as TranslateFn });
  const errors: unknown[] = [];
  const successes: string[] = [];
  const warnings: string[] = [];
  runtime.reportRequestError = (_prefix, error) => { errors.push(error); };
  runtime.notifySuccess = (message) => { successes.push(message); };
  runtime.notifyInfo = (message) => { warnings.push(message); };
  const load = createLoadActions(runtime);
  const workspace = createWorkspaceActions(runtime, load);
  const subtitles = createSubtitleActions(runtime, load);
  return { get state() { return state; }, setters, load, workspace, subtitles, errors, successes, warnings };
}

interface PendingFetch {
  url: string;
  method: string;
  signal: AbortSignal | null | undefined;
  reply: (body: unknown, status?: number) => void;
}
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined;
function deferredFetch() {
  const requests: PendingFetch[] = [];
  const mockFetch = (input: RequestInfo | URL, options?: RequestInit) => new Promise<Response>((resolve) => {
    // Deliberately deliver even after abort, to exercise commit guards as well as cancellation.
    requests.push({
      url: String(input), method: options?.method || "GET", signal: options?.signal,
      reply: (body, status = 200) => resolve(Response.json(body, { status }))
    });
  });
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation(Object.assign(mockFetch, { preconnect: globalThis.fetch.preconnect }));
  return requests;
}
afterEach(() => { fetchSpy?.mockRestore(); });
const page = (id: string, number = 1) => ({ items: [{ id, key: id, path: `/tv/${id}` }], page: number, pageSize: 30, total: 90, totalPages: 3 });

describe("library request ordering", () => {
  for (const domain of ["movie", "tv"] as const) {
    test(`${domain}: A -> B -> cached A cancels B without committing its response`, async () => {
      const h = harness();
      const requests = deferredFetch();
      const load = domain === "movie" ? h.load.loadMovieVideos : h.load.loadTvSeriesPage;
      const setQuery = (query: string) => h.setters.setQueryByType((prev) => ({ ...prev, [domain]: query }));

      setQuery("A");
      const first = load(); requests[0].reply(page("A")); await first;
      setQuery("B"); const stale = load();
      setQuery("A"); expect((await load()).status).toBe("success");
      expect(requests).toHaveLength(2);
      expect(requests[1].signal?.aborted).toBe(true);
      requests[1].reply(page("B"));
      expect((await stale).status).toBe("cancelled");
      expect(domain === "movie" ? h.state.movieVideos[0].id : h.state.tvSeriesRows[0].key).toBe("A");
      expect(h.errors).toHaveLength(0);
    });

    test(`${domain}: duplicate loads coalesce, forced loads replace in-flight requests`, async () => {
      const h = harness(); const requests = deferredFetch();
      const load = domain === "movie" ? h.load.loadMovieVideos : h.load.loadTvSeriesPage;
      const first = load(); const duplicate = load();
      expect(requests).toHaveLength(1);
      const forced = load({ force: true });
      expect(requests).toHaveLength(2);
      expect(requests[0].signal?.aborted).toBe(true);
      requests[0].reply(page("old")); await first; await duplicate;
      expect(domain === "movie" ? h.state.pending.movieList : h.state.pending.tvSeriesList).toBe(true);
      const joinNew = load();
      expect(requests).toHaveLength(2);
      requests[1].reply(page("new"));
      expect((await forced).status).toBe("success"); await joinNew;
      expect(domain === "movie" ? h.state.pending.movieList : h.state.pending.tvSeriesList).toBe(false);
    });

    test(`${domain}: newest page wins when responses arrive out of order`, async () => {
      const h = harness(); const requests = deferredFetch();
      const load = domain === "movie" ? h.load.loadMovieVideos : h.load.loadTvSeriesPage;
      const first = load({ page: 1 }); const second = load({ page: 2 });
      requests[1].reply(page("new", 2)); await second;
      requests[0].reply(page("old", 1)); await first;
      expect(domain === "movie" ? h.state.moviePager.page : h.state.tvSeriesPager.page).toBe(2);
    });
  }

  test("episodes: returning to cached series cancels the other series", async () => {
    const h = harness(); const requests = deferredFetch();
    const first = h.load.requestTvVideosForPath("/tv/A");
    expect(new URL(requests[0].url, "http://localhost").searchParams.get("seriesKey")).toBe("/tv/A");
    requests[0].reply({ ...page("A"), totalPages: 1 }); await first;
    const stale = h.load.requestTvVideosForPath("/tv/B");
    await h.load.requestTvVideosForPath("/tv/A");
    expect(requests[1].signal?.aborted).toBe(true);
    requests[1].reply({ ...page("B"), totalPages: 1 }); await stale;
    expect(h.state.tvEpisodesPath).toBe("/tv/A");
    expect(h.state.tvEpisodes[0].id).toBe("A");
  });

  test("episodes: a refresh for the old series does not cancel navigation", async () => {
    const h = harness();
    const requests = deferredFetch();
    const first = h.load.requestTvVideosForPath("/tv/A");
    requests[0].reply({ ...page("A"), totalPages: 1 });
    await first;

    const next = h.load.requestTvVideosForPath("/tv/B");
    await h.load.refreshTvVideosForPath("/tv/A");
    expect(requests).toHaveLength(2);
    expect(requests[1].signal?.aborted).toBe(false);
    requests[1].reply({ ...page("B"), totalPages: 1 });
    expect((await next).status).toBe("success");
    expect(h.state.tvEpisodesPath).toBe("/tv/B");
    expect(h.state.tvEpisodes[0].id).toBe("B");
  });

  test("manual scan requests a full reconciliation even when discovery finds directories", async () => {
    const h = harness();
    const writes: { path: string; body: RequestInit["body"] }[] = [];
    const mockFetch = async (input: RequestInfo | URL, options?: RequestInit) => {
      const path = String(input);
      if (options?.method === "POST") {
        writes.push({ path, body: options.body });
      }
      if (path.endsWith("/api/scan/directories")) {
        return Response.json({ movie: [{ path: "/movies/Present" }], tv: [] });
      }
      return Response.json({ videoCount: 1, items: [], totalPages: 1 });
    };
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(Object.assign(mockFetch, { preconnect: globalThis.fetch.preconnect }));

    await h.workspace.triggerScan();
    expect(writes.map(({ path }) => path.split("/api/")[1])).toEqual(["scan/directories", "scan/files"]);
    expect(writes[1].body).toBeUndefined();
    expect(h.errors).toHaveLength(0);
  });

  test("failed force refresh invalidates the old cache and allows retry", async () => {
    const h = harness(); const requests = deferredFetch();
    const first = h.load.loadMovieVideos(); requests[0].reply(page("old")); await first;
    const forced = h.load.loadMovieVideos({ force: true }); requests[1].reply({ error: "offline" }, 503);
    expect((await forced).status).toBe("failed");
    const retry = h.load.loadMovieVideos(); expect(requests).toHaveLength(3);
    requests[2].reply(page("new")); await retry;
    expect(h.state.movieVideos[0].id).toBe("new");
  });

  test("cleanup cancels loads and ignores responses delivered after disposal", async () => {
    const h = harness(); const requests = deferredFetch();
    const tasks = [h.load.loadMovieVideos(), h.load.loadTvSeriesPage(), h.load.loadLogs()];
    h.load.cancelMovieLoads(); h.load.cancelTvLoads(); h.load.cancelMiscLoads();
    for (const request of requests) { expect(request.signal?.aborted).toBe(true); request.reply(page("stale")); }
    expect((await Promise.all(tasks)).every((result) => result.status === "cancelled")).toBe(true);
    expect(h.state.movieVideos).toEqual([]); expect(h.state.tvSeriesRows).toEqual([]); expect(h.state.logs).toEqual([]);
  });
});

describe("batch subtitle refresh", () => {
  for (const action of ["upload", "delete", "season install"] as const) {
    test(`${action} keeps the success count and reports refresh failures`, async () => {
      const h = harness();
      h.setters.setSelectedTvDirPath("/tv/A");
      h.setters.setTvVideosRequestedPath("/tv/A");
      const mockFetch = async (input: RequestInfo | URL, options?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/tv/series?")) {
          return Response.json({ error: "offline" }, { status: 503 });
        }
        if (options?.method === "POST" && url.endsWith("/season-install")) {
          return Response.json({ results: [{ ok: true, videoId: "episode" }] });
        }
        return Response.json({ items: [], totalPages: 1 });
      };
      fetchSpy = spyOn(globalThis, "fetch").mockImplementation(Object.assign(mockFetch, { preconnect: globalThis.fetch.preconnect }));
      const video = { id: "episode", fileName: "episode.mkv" } as Video;
      const subtitle = { id: "subtitle", fileName: "episode.srt" } as Subtitle;

      const result = action === "upload"
        ? await h.subtitles.uploadBatchSubtitles([{ video, file: new File(["subtitle"], "episode.srt"), label: "en" }])
        : action === "delete"
          ? await h.subtitles.removeSubtitlesBatch([{ video, subtitle }])
          : await h.subtitles.installSubHDSeasonPack({
            cacheToken: "pack",
            mappings: [{ videoId: video.id, archiveEntry: "episode.srt" }]
          });

      expect(result).toEqual({
        total: 1,
        success: 1,
        failed: 0,
        errors: [action === "season install" ? "toast.seasonInstallRefreshFailed" : "toast.afterMutationRefreshFailed"]
      });
      expect(h.warnings).toHaveLength(1);
      expect(h.successes).toHaveLength(0);
    });
  }
});

describe("logs and refresh outcomes", () => {
  test("logs: late page cannot replace a newer page", async () => {
    const h = harness(); const requests = deferredFetch();
    const first = h.load.loadLogs({ page: 1 }); const second = h.load.loadLogs({ page: 2 });
    requests[2].reply(page("new", 2));
    requests[3].reply({ actions: ["scan"] });
    await second;
    requests[0].reply(page("old", 1));
    requests[1].reply({ actions: ["upload"] });
    await first;
    expect(h.state.logsPager.page).toBe(2); expect(h.state.logs[0].id).toBe("new");
    expect(h.state.logActions).toEqual(["scan"]);
    expect(h.state.pending.logs).toBe(false);
  });

  for (const deleteSucceeds of [true, false]) {
    test(`logs: DELETE ${deleteSucceeds ? "success" : "failure"} blocks in-flight loads and permits subsequent refresh`, async () => {
      const h = harness(); const requests = deferredFetch();
      const initial = h.load.loadLogs();
      requests[0].reply(page("existing"));
      requests[1].reply({ actions: ["upload"] });
      await initial;
      const stale = h.load.loadLogs(); const clear = h.workspace.clearLogs();
      expect(requests[2].signal?.aborted).toBe(true);
      expect(requests[3].signal?.aborted).toBe(true);
      expect((await h.load.loadLogs()).status).toBe("cancelled");
      expect(requests).toHaveLength(5); expect(requests[4].method).toBe("DELETE");
      expect(requests[4].url).not.toContain("action=");
      requests[4].reply(deleteSucceeds ? {} : { error: "offline" }, deleteSucceeds ? 200 : 503);
      expect(await clear).toBe(deleteSucceeds);
      requests[2].reply(page("stale"));
      requests[3].reply({ actions: ["upload"] });
      await stale;
      expect(h.state.logs.map((log) => log.id)).toEqual(deleteSucceeds ? [] : ["existing"]);
      const refreshed = h.load.loadLogs();
      requests[5].reply(page("fresh"));
      requests[6].reply({ actions: ["clear_logs"] });
      await refreshed;
      expect(h.state.logs[0].id).toBe("fresh"); expect(h.state.pending.logs).toBe(false);
    });
  }

  for (const tab of ["movie", "tv", "dashboard", "settings"] satisfies ActiveTab[]) {
    for (const ok of [true, false]) {
      test(`${tab} refresh ${ok ? "reports success" : "does not report success on failure"}`, async () => {
        const h = harness(); const requests = deferredFetch(); h.setters.setActiveTab(tab);
        const refresh = h.workspace.refreshActiveTab();
        requests.forEach((request, index) => request.reply(ok || index > 0 ? page("fresh") : { error: "offline" }, ok || index > 0 ? 200 : 503));
        await refresh;
        expect(h.successes).toHaveLength(ok ? 1 : 0); expect(h.errors).toHaveLength(ok ? 0 : 1);
        expect(h.state.pending.refreshTab).toBeNull();
      });
    }
  }

  test("a superseded refresh stays silent while its replacement reports success", async () => {
    const h = harness(); const requests = deferredFetch(); h.setters.setActiveTab("movie");
    const first = h.workspace.refreshActiveTab();
    const second = h.workspace.refreshActiveTab();
    requests[0].reply({ error: "obsolete failure" }, 503); await first;
    expect(h.errors).toHaveLength(0); expect(h.successes).toHaveLength(0);
    expect(h.state.pending.refreshTab).toBe("movie");
    requests[1].reply(page("fresh")); await second;
    expect(h.successes).toHaveLength(1);
  });

  test("a superseded dashboard refresh stays silent even when requests coalesce", async () => {
    const h = harness(); const requests = deferredFetch(); h.setters.setActiveTab("dashboard");
    const first = h.workspace.refreshActiveTab();
    const second = h.workspace.refreshActiveTab();
    // scan, directories, version, logs, and distinct log actions. The second refresh coalesces.
    expect(requests).toHaveLength(5);
    requests.forEach((request) => request.reply(page("fresh")));
    await Promise.all([first, second]);
    expect(h.successes).toHaveLength(1);
    expect(h.state.pending.refreshTab).toBeNull();
  });

  test("loads can restart after effect cleanup while the cancelled response is still pending", async () => {
    const h = harness(); const requests = deferredFetch();
    const first = h.load.loadTvSeriesPage(); h.load.cancelTvLoads();
    const restarted = h.load.loadTvSeriesPage();
    requests[1].reply(page("fresh")); await restarted;
    requests[0].reply(page("stale")); await first;
    expect(h.state.tvSeriesRows[0].key).toBe("fresh");
    expect(h.state.pending.tvSeriesList).toBe(false);
  });

  test("TV refresh does not report success if episode loading fails", async () => {
    const h = harness(); const requests = deferredFetch();
    h.setters.setSelectedTvDirPath("/tv/A"); h.setters.setTvVideosRequestedPath("/tv/A");
    const refresh = h.workspace.refreshActiveTab();
    requests[0].reply(page("A")); requests[1].reply({ error: "offline" }, 503);
    await refresh; expect(h.successes).toHaveLength(0); expect(h.errors).toHaveLength(1);
  });

  test("scan reload invalidates stale TV episode cache even when another series is selected", async () => {
    const h = harness();
    let episodeFetchCount = 0;
    const mockFetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/videos?") && url.includes("mediaType=tv")) {
        episodeFetchCount += 1;
        return Response.json({ ...page(`ep-v${episodeFetchCount}`), totalPages: 1 });
      }
      if (url.endsWith("/api/scan/directories")) {
        return Response.json({ movie: [], tv: [{ path: "/tv/A" }, { path: "/tv/B" }] });
      }
      if (url.includes("/api/logs/actions")) {
        return Response.json({ actions: [] });
      }
      return Response.json({ items: [], totalPages: 1 });
    };
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(Object.assign(mockFetch, { preconnect: globalThis.fetch.preconnect }));

    await h.load.requestTvVideosForPath("/tv/B");
    expect(episodeFetchCount).toBe(1);
    expect(h.state.tvEpisodes[0].id).toBe("ep-v1");

    // Simulate selection shifting to /tv/A before scan finishes.
    h.setters.setSelectedTvDirPath("/tv/A");
    await h.workspace.reloadLibraryAfterScan();

    // Reopening /tv/B must refetch instead of hitting the stale pre-scan cache.
    await h.load.requestTvVideosForPath("/tv/B");
    expect(episodeFetchCount).toBe(2);
    expect(h.state.tvEpisodes[0].id).toBe("ep-v2");
  });
});

describe("subtitle provider routing", () => {
  test("generic provider actions route by providerId and default to subhd", async () => {
    const h = harness();
    const calls: { url: string; method: string; body?: RequestInit["body"] }[] = [];
    const mockFetch = async (input: RequestInfo | URL, options?: RequestInit) => {
      const url = String(input);
      calls.push({ url, method: options?.method || "GET", body: options?.body });
      if (url.includes("/season-packs") || url.includes("/search")) {
        return Response.json({ provider: "assrt", query: "Show S01", season: 1, items: [] });
      }
      if (url.endsWith("/download")) {
        return Response.json({ id: "sub" });
      }
      if (url.endsWith("/season-prepare")) {
        return Response.json({ cacheToken: "cache", sid: "sid", fileName: "pack.zip", entries: [], suggestedMappings: [] });
      }
      if (url.endsWith("/season-install")) {
        return Response.json({ results: [] });
      }
      if (url.includes("/api/videos/")) {
        return Response.json({ id: "v1", mediaType: "movie", subtitles: [], updatedAt: "" });
      }
      return Response.json({ items: [], totalPages: 1 });
    };
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(Object.assign(mockFetch, { preconnect: globalThis.fetch.preconnect }));
    const video = { id: "v1", mediaType: "movie", subtitles: [] } as unknown as Video;

    await h.subtitles.searchSubHDSubtitles(video, { query: "Show S01", providerId: "assrt" });
    await h.subtitles.searchSubHDSeasonPacks(video, { query: "Show S01", season: 1, providerId: "assrt" });
    await h.subtitles.downloadSubHDSubtitle(video, "602333", { providerId: "assrt", archiveEntry: "a.srt" });
    await h.subtitles.prepareSubHDSeasonPack({ providerId: "assrt", sid: "602333", videoIds: ["v1"], season: 1 });
    await h.subtitles.installSubHDSeasonPack({
      providerId: "assrt",
      cacheToken: "cache",
      mappings: [{ videoId: "v1", archiveEntry: "S01E01.srt" }]
    });
    await h.subtitles.searchSubHDSubtitles(video, { query: "legacy" });

    const mutationCalls = calls.filter((call) => call.method === "POST");
    expect(calls[0].url).toBe("/api/videos/v1/subtitles/providers/assrt/search?q=Show+S01");
    expect(calls[1].url).toBe("/api/videos/v1/subtitles/providers/assrt/season-packs?q=Show+S01&season=1");
    expect(calls.some((call) => call.url === "/api/videos/v1/subtitles/providers/assrt/download")).toBe(true);
    expect(calls.some((call) => call.url === "/api/subtitles/providers/assrt/season-prepare")).toBe(true);
    expect(calls.some((call) => call.url === "/api/subtitles/providers/assrt/season-install")).toBe(true);
    expect(calls.some((call) => call.url === "/api/videos/v1/subtitles/providers/subhd/search?q=legacy")).toBe(true);

    const downloadCall = mutationCalls.find((call) => call.url.endsWith("/download"));
    const downloadBody = JSON.parse(String(downloadCall?.body || "{}"));
    expect(downloadBody).toEqual({ sid: "602333", archiveEntry: "a.srt" });
    const prepareCall = mutationCalls.find((call) => call.url.endsWith("/season-prepare"));
    const prepareBody = JSON.parse(String(prepareCall?.body || "{}"));
    expect(prepareBody.providerId).toBeUndefined();
    expect(prepareBody.sid).toBe("602333");
    const installCall = mutationCalls.find((call) => call.url.endsWith("/season-install"));
    const installBody = JSON.parse(String(installCall?.body || "{}"));
    expect(installBody.providerId).toBeUndefined();
    expect(installBody.cacheToken).toBe("cache");
  });
});

test("playback refresh updates only badges after the list is usable, ignoring superseded responses", async () => {
  const h = harness();
  const requests = deferredFetch();
  const load = h.load.loadMovieVideos();
  const items = [{ id: "a", playbackPending: true }, { id: "b", playbackPending: true, playback: { played: true } }];
  requests[0].reply({ items });
  await load;
  expect(h.state.pending.movieList).toBe(false);
  expect(requests[1].url).toContain("/api/videos/playback");
  h.setters.setMovieVideos((videos) => videos.map((video) => ({ ...video, subtitles: [{ id: "edited" } as Subtitle] })));
  requests[1].reply({ a: { inProgress: true }, b: null });
  await Bun.sleep(0);
  expect(h.state.movieVideos[0].playback?.inProgress).toBe(true);
  expect(h.state.movieVideos[0].subtitles[0].id).toBe("edited");
  expect(h.state.movieVideos[1].playback).toBeUndefined();

  const old = h.load.loadMovieVideos({ force: true });
  requests[2].reply({ items });
  await old;
  const newer = h.load.loadMovieVideos({ force: true });
  requests[4].reply({ items: [{ id: "a" }] });
  await newer;
  expect(requests[3].signal?.aborted).toBe(true);
  requests[3].reply({ a: { played: true } });
  await Bun.sleep(0);
  expect(h.state.movieVideos[0].playback).toBeUndefined();
});
