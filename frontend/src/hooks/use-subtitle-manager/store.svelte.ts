import { untrack } from "svelte";
import { useI18n } from "@/lib/i18n";
import type { Pager, TvSeasonOption, TvSeriesSummary, Video } from "@/lib/types";
import { normalizeForCompare } from "@/lib/subtitle-manager/path-utils";
import { formatTimeWithLocale, resolveLocalizedText } from "@/lib/subtitle-manager/messages";

import { createSubtitleManagerController } from "./controller";
import {
  buildTvSeasonOptions,
  filterTvVideosBySeason,
  selectMovieVideos,
  selectTvRootPath,
  selectTvSeries,
  selectTvSeriesVideos,
  selectVideo,
  shouldShowTvScanPrompt
} from "./selectors";
import { createInitialState, createStateSetters, reducer, type StateAction } from "./state";
import type {
  SubtitleManagerController,
  SubtitleManagerRefs,
  SubtitleManagerResult,
  SubtitleManagerSelectors,
  SubtitleManagerState
} from "./types";

export class SubtitleManagerStore {
  #i18n = useI18n();
  #state = $state<SubtitleManagerState>(createInitialState());

  // Granular derived values keep each selector's dependencies (and references) isolated.
  #movieVideos = $derived(selectMovieVideos(this.#state.movieVideos));
  #moviePager = $derived(this.#state.moviePager);
  #tvPager = $derived(this.#state.tvSeriesPager);
  #tvRootPath = $derived(selectTvRootPath(this.#state.directoryScan));
  #selectedTvSeries = $derived(selectTvSeries(this.#state.tvSeriesRows, this.#state.selectedTvDirPath));
  #selectedTvSeriesPath = $derived(this.#selectedTvSeries?.path ?? "");
  #selectedTvSeriesVideos = $derived(
    selectTvSeriesVideos(
      this.#selectedTvSeriesPath,
      this.#state.selectedTvDirPath,
      this.#state.tvEpisodes,
      this.#state.tvEpisodesPath,
      this.#state.tvVideosRequestedPath
    )
  );
  #tvSeasonOptions = $derived(buildTvSeasonOptions(this.#selectedTvSeriesVideos, this.#i18n.t));
  #sortedTvVideos = $derived(
    filterTvVideosBySeason(this.#selectedTvSeriesVideos, this.#tvSeasonOptions, this.#state.selectedTvSeason)
  );
  #selectedMovie = $derived(selectVideo(this.#movieVideos, this.#state.selectedVideoIdByType.movie));
  #selectedTvVideo = $derived(selectVideo(this.#sortedTvVideos, this.#state.selectedVideoIdByType.tv));
  #scanLastFinishedAt = $derived(this.#state.scanStatus?.lastFinishedAt);
  #showTvScanPrompt = $derived(
    shouldShowTvScanPrompt(
      this.#state.tvSeriesRows,
      this.#scanLastFinishedAt,
      this.#state.directoryScan.generatedAt
    )
  );

  get movieVideos(): Video[] { return this.#movieVideos; }
  get moviePager(): Pager { return this.#moviePager; }
  get tvPager(): Pager { return this.#tvPager; }
  get tvRootPath(): string { return this.#tvRootPath; }
  get selectedTvSeries(): TvSeriesSummary | null { return this.#selectedTvSeries; }
  get selectedTvSeriesVideos(): Video[] { return this.#selectedTvSeriesVideos; }
  get tvSeasonOptions(): TvSeasonOption[] { return this.#tvSeasonOptions; }
  get sortedTvVideos(): Video[] { return this.#sortedTvVideos; }
  get selectedMovie(): Video | null { return this.#selectedMovie; }
  get selectedTvVideo(): Video | null { return this.#selectedTvVideo; }
  get showTvScanPrompt(): boolean { return this.#showTvScanPrompt; }

  get state(): SubtitleManagerState {
    // Avoid tracking the whole state field; property reads on the proxy track individually.
    return untrack(() => this.#state);
  }
  refs: SubtitleManagerRefs = {
    pendingUploadsRef: { current: 0 },
    pendingLoadChannelsRef: { current: { movieList: 0, tvSeriesList: 0, tvEpisodes: 0, logs: 0 } },
    logsDialogOpenRef: { current: false }
  };
  setters = createStateSetters((action: StateAction) => {
    untrack(() => {
      const current = this.state;
      const next = reducer(current, action);
      if (next === current) return;
      for (const key of Object.keys(next) as (keyof SubtitleManagerState)[]) {
        if (next[key] !== current[key]) {
          (this.state as unknown as Record<string, unknown>)[key] = next[key];
        }
      }
    });
  });

  getState = () => this.state;

  get selectors(): SubtitleManagerSelectors {
    return this;
  }
}

export function createSubtitleManager() {
  const i18n = useI18n();
  const store = new SubtitleManagerStore();
  const getSelectors = () => store.selectors;
  const controller = createSubtitleManagerController({
    stateApi: store,
    getState: store.getState,
    getSelectors,
    getT: () => i18n.t
  });

  const uploadingMessage = $derived(resolveLocalizedText(store.state.uploadingMessageState, i18n.t));
  const formatTime = (value: string | undefined | null) => formatTimeWithLocale(i18n.locale, value);

  const result: SubtitleManagerResult = {
    core: {
      get activeTab() { return store.state.activeTab; },
      get pending() { return store.state.pending; },
      get uploading() { return store.state.uploading; },
      get uploadingMessage() { return uploadingMessage; },
      formatTime
    },
    dashboard: {
      get scanStatus() { return store.state.scanStatus; },
      get directoryScan() { return store.state.directoryScan; },
      get logs() { return store.state.logs; },
      get logsPager() { return store.state.logsPager; },
      get logsAction() { return store.state.logsAction; },
      get logActions() { return store.state.logActions; },
      get versionInfo() { return store.state.versionInfo; },
      setLogsPage: controller.setLogsPage,
      setLogsAction: controller.setLogsAction,
      refreshLogs: async (page = 1) => { await controller.loadLogs({ page }); },
      clearLogs: controller.clearLogs,
      setLogsDialogOpen: controller.setLogsDialogOpen
    },
    movie: {
      get query() { return store.state.queryByType.movie; },
      setQuery: controller.setMovieQuery,
      get videos() { return getSelectors().movieVideos; },
      get pager() { return getSelectors().moviePager; },
      get sortBy() { return store.state.movieSortBy; },
      get sortOrder() { return store.state.movieSortOrder; },
      get selectedVideo() { return getSelectors().selectedMovie; },
      get selectedVideoId() { return store.state.selectedVideoIdByType.movie; },
      selectVideo: controller.selectMovieVideo,
      setPage: controller.setMoviePage,
      setPageSize: controller.setMoviePageSize,
      setSortBy: controller.setMovieSortBy,
      toggleSortOrder: controller.toggleMovieSortOrder
    },
    tv: {
      get query() { return store.state.queryByType.tv; },
      setQuery: controller.setTvQuery,
      get rows() { return store.state.tvSeriesRows; },
      get pager() { return getSelectors().tvPager; },
      get sortBy() { return store.state.tvSeriesSortBy; },
      get sortOrder() { return store.state.tvSeriesSortOrder; },
      get selectedSeries() { return getSelectors().selectedTvSeries; },
      get selectedSeason() { return store.state.selectedTvSeason; },
      get seasonOptions() { return getSelectors().tvSeasonOptions; },
      get videos() { return getSelectors().sortedTvVideos; },
      get seriesVideos() { return getSelectors().selectedTvSeriesVideos; },
      get selectedVideo() { return getSelectors().selectedTvVideo; },
      get selectedVideoId() { return store.state.selectedVideoIdByType.tv; },
      get showScanPrompt() { return getSelectors().showTvScanPrompt; },
      selectSeries: controller.selectTvDirectory,
      selectVideo: controller.selectTvVideo,
      setSelectedSeason: controller.setSelectedTvSeason,
      setPage: controller.setTvPage,
      setPageSize: controller.setTvPageSize,
      setSortBy: controller.setTvSeriesSortBy,
      toggleSortOrder: controller.toggleTvSeriesSortOrder,
      loadWorkspace: controller.loadTvWorkspace,
      loadBatchCandidates: controller.loadTvBatchCandidates
    },
    actions: {
      switchTab: controller.switchTab,
      triggerScan: controller.triggerScan,
      refreshActiveTab: controller.refreshActiveTab,
      uploadSubtitle: controller.uploadSubtitle,
      replaceSubtitle: controller.replaceSubtitle,
      convertSubtitleToAss: controller.convertSubtitleToAss,
      offsetSubtitleTiming: controller.offsetSubtitleTiming,
      removeSubtitle: controller.removeSubtitle,
      removeSubtitlesBatch: controller.removeSubtitlesBatch,
      previewSubtitle: controller.previewSubtitle,
      searchSubHDSubtitles: controller.searchSubHDSubtitles,
      searchSubHDSeasonPacks: controller.searchSubHDSeasonPacks,
      downloadSubHDSubtitle: controller.downloadSubHDSubtitle,
      uploadBatchSubtitles: controller.uploadBatchSubtitles,
      prepareSubHDSeasonPack: controller.prepareSubHDSeasonPack,
      installSubHDSeasonPack: controller.installSubHDSeasonPack,
      refreshVideoAfterMutation: controller.refreshVideoAfterMutation,
      refreshSeriesVideos: controller.refreshSeriesVideos
    }
  };

  return { store, controller, result };
}

export function setupSubtitleManagerEffects(
  store: SubtitleManagerStore,
  controller: SubtitleManagerController,
  getSelectors: () => SubtitleManagerSelectors
) {
  const { setters, refs } = store;
  void refs;
  const {
    setSelectedTvDirPath,
    setSelectedTvSeason,
    setSelectedVideoIdByType,
    setLoadedTabs
  } = setters;

  // Ensure the selected TV directory still exists on the current series page.
  $effect(() => {
    const selectedNorm = normalizeForCompare(store.state.selectedTvDirPath);
    const existsInCurrentPage = store.state.tvSeriesRows.some((item) => normalizeForCompare(item.path) === selectedNorm);
    if (selectedNorm && existsInCurrentPage) {
      return;
    }
    if (store.state.tvSeriesRows.length > 0) {
      setSelectedTvDirPath(store.state.tvSeriesRows[0].path);
      return;
    }
    if (store.state.selectedTvDirPath !== "") {
      setSelectedTvDirPath("");
    }
  });

  // Reset season when switching series.
  $effect(() => {
    void store.state.selectedTvDirPath;
    setSelectedTvSeason("");
  });

  // Keep selected season valid.
  $effect(() => {
    const options = getSelectors().tvSeasonOptions;
    if (options.length === 0) {
      if (store.state.selectedTvSeason !== "") setSelectedTvSeason("");
      return;
    }
    const exists = options.some((item) => item.value === store.state.selectedTvSeason);
    if (!exists) {
      const latest = options[options.length - 1];
      setSelectedTvSeason(latest?.value || "");
    }
  });

  // Keep selected movie video valid.
  $effect(() => {
    const videos = getSelectors().movieVideos;
    setSelectedVideoIdByType((prev) => {
      if (videos.length === 0) {
        return prev.movie === "" ? prev : { ...prev, movie: "" };
      }
      if (videos.some((video) => video.id === prev.movie)) return prev;
      return { ...prev, movie: videos[0].id };
    });
  });

  // Keep selected TV episode valid.
  $effect(() => {
    const videos = getSelectors().sortedTvVideos;
    setSelectedVideoIdByType((prev) => {
      if (videos.length === 0) {
        return prev.tv === "" ? prev : { ...prev, tv: "" };
      }
      if (videos.some((video) => video.id === prev.tv)) return prev;
      return { ...prev, tv: videos[0].id };
    });
  });

  // Reload movie list when query/sort changes.
  let previousMovieQuery: string | null = null;
  $effect(() => {
    const key = JSON.stringify([store.state.queryByType.movie, store.state.movieSortBy, store.state.movieSortOrder]);
    if (previousMovieQuery === null) {
      previousMovieQuery = key;
      return;
    }
    if (previousMovieQuery === key) return;
    previousMovieQuery = key;
    untrack(() => {
      void controller.loadMovieVideos({ page: 1 });
    });
  });

  // Reload TV series list when query/sort changes.
  let previousTvQuery: string | null = null;
  $effect(() => {
    const key = JSON.stringify([store.state.queryByType.tv, store.state.tvSeriesSortBy, store.state.tvSeriesSortOrder]);
    if (previousTvQuery === null) {
      previousTvQuery = key;
      return;
    }
    if (previousTvQuery === key) return;
    previousTvQuery = key;
    untrack(() => {
      void controller.loadTvSeriesPage({ page: 1 });
    });
  });

  // Poll scan status.
  $effect(() => {
    const scanRunning = Boolean(store.state.scanStatus?.running);
    const intervalMs = scanRunning ? 2000 : 5000;
    const timer = window.setInterval(() => {
      void controller.loadScanStatus({ quiet: true });
    }, intervalMs);
    return () => window.clearInterval(timer);
  });

  // Detect scan completion and reload library.
  let wasScanRunning = false;
  let scanStatusHydrated = false;
  let lastFinishedAt: string | undefined;
  $effect(() => {
    const scanRunning = Boolean(store.state.scanStatus?.running);
    const scanFinishedAt = store.state.scanStatus?.lastFinishedAt;
    const hasScanStatus = Boolean(store.state.scanStatus);
    const scanPending = store.state.pending.scan;
    if (!scanStatusHydrated) {
      if (!hasScanStatus) return;
      scanStatusHydrated = true;
      wasScanRunning = scanRunning;
      lastFinishedAt = scanFinishedAt;
      return;
    }
    const finishedChanged = Boolean(scanFinishedAt && scanFinishedAt !== lastFinishedAt);
    const runningStopped = wasScanRunning && !scanRunning;
    if (!scanPending && (runningStopped || finishedChanged)) {
      untrack(() => {
        void controller.reloadLibraryAfterScan();
      });
    }
    wasScanRunning = scanRunning;
    if (scanFinishedAt) lastFinishedAt = scanFinishedAt;
  });

  // Initial bootstrap.
  $effect(() => {
    let active = true;
    untrack(() => {
      void (async () => {
        try {
          const results = await Promise.all([
            controller.loadScanStatus(),
            controller.loadDirectoryScanResult(),
            controller.loadVersionInfo()
          ]);
          if (!active) return;
          if (results.every((result) => result.status === "success")) {
            setLoadedTabs((prev) => ({ ...prev, dashboard: true }));
          }
          const tvResult = await controller.loadTvSeriesPage({ page: 1 });
          if (active && tvResult.status === "success") setLoadedTabs((prev) => ({ ...prev, tv: true }));
        } finally {
          if (active) controller.finishBootstrapping();
        }
      })();
    });
    return () => {
      active = false;
      controller.cancelLoads();
    };
  });

}

