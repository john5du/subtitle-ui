import { useI18n } from "@/lib/i18n";
import type { ActiveTab, Video } from "@/lib/types";
import {
  createSubtitleManager,
  setupSubtitleManagerEffects
} from "@/hooks/use-subtitle-manager";

import type { TvDrawerMode } from "../types";

export function createSubtitleManagerScreenModel() {
  const i18n = useI18n();
  const { store, controller, result: manager } = createSubtitleManager();
  setupSubtitleManagerEffects(store, controller, () => store.selectors);

  const { core, dashboard, movie, tv, actions } = manager;

  let movieManagerOpen = $state(false);
  let tvDrawerOpen = $state(false);
  let tvDrawerMode = $state<TvDrawerMode>("manage");

  const operationLocked = $derived(core.pending.scan || core.uploading || Boolean(core.pending.refreshTab));
  const scanPending = $derived(core.pending.scan);
  const refreshPending = $derived(core.pending.refreshTab === core.activeTab);

  const navItems = $derived<Array<{ key: ActiveTab; label: string }>>([
    { key: "tv", label: i18n.t("nav.tv") },
    { key: "movie", label: i18n.t("nav.movie") },
    { key: "dashboard", label: i18n.t("nav.overview") },
    { key: "settings", label: i18n.t("nav.settings") }
  ]);

  function openMovieManager(video: Video) {
    movie.selectVideo(video);
    movieManagerOpen = true;
  }

  function openTvManagerForSeries(path: string) {
    tv.selectSeries(path);
    tvDrawerMode = "manage";
    tvDrawerOpen = true;
    void tv.loadWorkspace(path);
  }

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
      setPage: movie.setPage,
      setPageSize: movie.setPageSize,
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
      setPage: tv.setPage,
      setPageSize: tv.setPageSize,
      openManagerForSeries: openTvManagerForSeries,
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
      get scanLoading() { return scanPending; }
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
      setMovieManagerOpen(value: boolean) {
        movieManagerOpen = value;
      },
      get tvDrawerOpen() { return tvDrawerOpen; },
      setTvDrawerOpen(value: boolean) {
        tvDrawerOpen = value;
      },
      get tvDrawerMode() { return tvDrawerMode; },
      setTvDrawerMode(value: TvDrawerMode) {
        tvDrawerMode = value;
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
