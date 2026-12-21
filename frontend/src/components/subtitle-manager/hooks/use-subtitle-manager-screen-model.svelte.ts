import { useI18n } from "@/lib/i18n";
import type { ActiveTab, Video } from "@/lib/types";
import {
  createSubtitleManager,
  setupSubtitleManagerEffects
} from "@/hooks/use-subtitle-manager";

import type { SubtitleDetailsPanelHandle, TvDrawerMode } from "../types";

export function createSubtitleManagerScreenModel() {
  const i18n = useI18n();
  const { store, controller, result: manager } = createSubtitleManager();
  setupSubtitleManagerEffects(store, controller, () => store.selectors);

  const { core, dashboard, movie, tv, actions } = manager;

  let movieManagerOpen = $state(false);
  let tvDrawerOpen = $state(false);
  let tvDrawerMode = $state<TvDrawerMode>("manage");
  let pendingMovieUploadPick = $state(false);
  const movieDetailsRef: { current: SubtitleDetailsPanelHandle | null } = { current: null };

  const operationLocked = $derived(core.pending.scan || core.uploading || Boolean(core.pending.refreshTab));
  const scanPending = $derived(core.pending.scan);
  const refreshPending = $derived(core.pending.refreshTab === core.activeTab);

  const navItems = $derived<Array<{ key: ActiveTab; label: string }>>([
    { key: "tv", label: i18n.t("nav.tv") },
    { key: "movie", label: i18n.t("nav.movie") },
    { key: "dashboard", label: i18n.t("nav.overview") },
    { key: "settings", label: i18n.t("nav.settings") }
  ]);

  function openMovieUploadPicker(video?: Video) {
    const targetVideo = video || movie.selectedVideo;
    if (!targetVideo) return;
    movie.selectVideo(targetVideo);
    pendingMovieUploadPick = true;
    movieManagerOpen = true;
  }

  function openMovieManager(video?: Video) {
    const targetVideo = video || movie.selectedVideo;
    if (!targetVideo) return;
    movie.selectVideo(targetVideo);
    movieManagerOpen = true;
  }

  function openTvManager() {
    const targetSeries = tv.selectedSeries;
    if (!targetSeries) return;
    tv.selectSeries(targetSeries.path);
    tvDrawerMode = "manage";
    tvDrawerOpen = true;
    void tv.loadWorkspace(targetSeries.path);
  }

  function openTvManagerForSeries(path: string) {
    tv.selectSeries(path);
    tvDrawerMode = "manage";
    tvDrawerOpen = true;
    void tv.loadWorkspace(path);
  }

  function openTvBatchDialog() {
    const targetSeries = tv.selectedSeries;
    if (!targetSeries) return;
    tv.selectSeries(targetSeries.path);
    tvDrawerMode = "batch";
    tvDrawerOpen = true;
    void tv.loadWorkspace(targetSeries.path);
  }

  function openTvBatchDialogForSeries(path: string) {
    tv.selectSeries(path);
    tvDrawerMode = "batch";
    tvDrawerOpen = true;
    void tv.loadWorkspace(path);
  }

  $effect(() => {
    if (!movieManagerOpen || !pendingMovieUploadPick) return;
    const timer = window.setTimeout(() => {
      movieDetailsRef.current?.openUploadPicker();
      pendingMovieUploadPick = false;
    }, 0);
    return () => window.clearTimeout(timer);
  });

  async function switchTab(tab: ActiveTab) {
    movieManagerOpen = false;
    tvDrawerOpen = false;
    await actions.switchTab(tab);
  }

  return {
    shell: {
      get activeTab() { return core.activeTab; },
      get navItems() { return navItems; },
      get operationLocked() { return operationLocked; },
      get scanPending() { return scanPending; },
      get refreshPending() { return refreshPending; },
      switchTab,
      triggerScan: actions.triggerScan,
      refreshActiveTab: actions.refreshActiveTab
    },
    dashboard: {
      get scanStatus() { return dashboard.scanStatus; },
      get directoryScan() { return dashboard.directoryScan; },
      get logs() { return dashboard.logs; },
      get logsPager() { return dashboard.logsPager; },
      get logsAction() { return dashboard.logsAction; },
      get logActions() { return dashboard.logActions; },
      get versionInfo() { return dashboard.versionInfo; },
      setLogsPage: dashboard.setLogsPage,
      setLogsAction: dashboard.setLogsAction,
      refreshLogs: dashboard.refreshLogs,
      clearLogs: dashboard.clearLogs,
      setLogsDialogOpen: dashboard.setLogsDialogOpen,
      get pending() { return core.pending; },
      formatTime: core.formatTime
    },
    movie: {
      get query() { return movie.query; },
      setQuery: movie.setQuery,
      get videos() { return movie.videos; },
      get pager() { return movie.pager; },
      get sortBy() { return movie.sortBy; },
      get sortOrder() { return movie.sortOrder; },
      setSortBy: movie.setSortBy,
      toggleSortOrder: movie.toggleSortOrder,
      get pending() { return core.pending.movieList; },
      get selectedVideo() { return movie.selectedVideo; },
      selectVideo: movie.selectVideo,
      setPage: movie.setPage,
      setPageSize: movie.setPageSize,
      openUploadPicker: openMovieUploadPicker,
      openManager: openMovieManager
    },
    tv: {
      get query() { return tv.query; },
      setQuery: tv.setQuery,
      get rows() { return tv.rows; },
      get pager() { return tv.pager; },
      get sortBy() { return tv.sortBy; },
      get sortOrder() { return tv.sortOrder; },
      setSortBy: tv.setSortBy,
      toggleSortOrder: tv.toggleSortOrder,
      get pendingList() { return core.pending.tvSeriesList; },
      get showScanPrompt() { return tv.showScanPrompt; },
      selectSeries: tv.selectSeries,
      setPage: tv.setPage,
      setPageSize: tv.setPageSize,
      openManagerForSeries: openTvManagerForSeries,
      openBatchForSeries: openTvBatchDialogForSeries,
      get selectedSeries() { return tv.selectedSeries; },
      get selectedSeason() { return tv.selectedSeason; },
      get seasonOptions() { return tv.seasonOptions; },
      get videos() { return tv.videos; },
      get seriesVideos() { return tv.seriesVideos; },
      get selectedVideo() { return tv.selectedVideo; },
      get selectedVideoId() { return tv.selectedVideoId; },
      selectVideo: tv.selectVideo,
      setSelectedSeason: tv.setSelectedSeason,
      get episodesPending() { return core.pending.tvEpisodes; },
      get scanLoading() { return scanPending; },
      openManager: openTvManager,
      openBatchDialog: openTvBatchDialog
    },
    subtitleActions: {
      uploadSubtitle: actions.uploadSubtitle,
      replaceSubtitle: actions.replaceSubtitle,
      convertSubtitleToAss: actions.convertSubtitleToAss,
      offsetSubtitleTiming: actions.offsetSubtitleTiming,
      removeSubtitle: actions.removeSubtitle,
      previewSubtitle: actions.previewSubtitle,
      searchSubHDSubtitles: actions.searchSubHDSubtitles,
      downloadSubHDSubtitle: actions.downloadSubHDSubtitle,
      refreshVideoAfterMutation: actions.refreshVideoAfterMutation,
      refreshSeriesVideos: actions.refreshSeriesVideos,
      get uploading() { return core.uploading; },
      get uploadingMessage() { return core.uploadingMessage; },
      get subtitleAction() { return core.pending.subtitleAction; },
      formatTime: core.formatTime,
      get operationLocked() { return operationLocked; }
    },
    dialogs: {
      get movieManagerOpen() { return movieManagerOpen; },
      setMovieManagerOpen(value: boolean | ((prev: boolean) => boolean)) {
        movieManagerOpen = typeof value === "function" ? value(movieManagerOpen) : value;
      },
      movieDetailsRef,
      get tvDrawerOpen() { return tvDrawerOpen; },
      setTvDrawerOpen(value: boolean | ((prev: boolean) => boolean)) {
        tvDrawerOpen = typeof value === "function" ? value(tvDrawerOpen) : value;
      },
      get tvDrawerMode() { return tvDrawerMode; },
      setTvDrawerMode(value: TvDrawerMode | ((prev: TvDrawerMode) => TvDrawerMode)) {
        tvDrawerMode = typeof value === "function" ? value(tvDrawerMode) : value;
      },
      loadTvWorkspaceOnDemand: tv.loadWorkspace,
      loadTvBatchCandidates: tv.loadBatchCandidates,
      uploadBatchSubtitles: actions.uploadBatchSubtitles,
      removeSubtitlesBatch: actions.removeSubtitlesBatch,
      searchSubHDSeasonPacks: actions.searchSubHDSeasonPacks,
      prepareSubHDSeasonPack: actions.prepareSubHDSeasonPack,
      installSubHDSeasonPack: actions.installSubHDSeasonPack
    }
  };
}

export type SubtitleManagerScreenModel = ReturnType<typeof createSubtitleManagerScreenModel>;
