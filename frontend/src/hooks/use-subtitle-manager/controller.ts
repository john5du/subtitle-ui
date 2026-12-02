import type { TranslateFn } from "@/lib/i18n";

import { createControllerRuntime } from "./controller-runtime";
import { createLoadActions } from "./controller-load";
import { createSubtitleActions } from "./controller-subtitles";
import { createWorkspaceActions } from "./controller-workspace";
import type {
  SubtitleManagerController,
  SubtitleManagerSelectors,
  SubtitleManagerState,
  SubtitleManagerStateApi
} from "./types";

interface CreateSubtitleManagerControllerParams {
  stateApi: SubtitleManagerStateApi;
  getState: () => SubtitleManagerState;
  getSelectors: () => SubtitleManagerSelectors;
  getT: () => TranslateFn;
}

export function createSubtitleManagerController({
  stateApi,
  getState,
  getSelectors,
  getT
}: CreateSubtitleManagerControllerParams): SubtitleManagerController {
  const runtime = createControllerRuntime({ stateApi, getState, getSelectors, getT });
  const load = createLoadActions(runtime);
  const workspace = createWorkspaceActions(runtime, load);
  const subtitles = createSubtitleActions(runtime, load);

  return {
    cancelLoads: () => { load.cancelMovieLoads(); load.cancelTvLoads(); load.cancelMiscLoads(); },
    finishBootstrapping: runtime.finishBootstrapping,
    loadVersionInfo: load.loadVersionInfo,
    loadScanStatus: load.loadScanStatus,
    loadDirectoryScanResult: load.loadDirectoryScanResult,
    loadLogs: load.loadLogs,
    clearLogs: workspace.clearLogs,
    loadMovieVideos: load.loadMovieVideos,
    loadTvSeriesPage: load.loadTvSeriesPage,
    refreshTvVideosForPath: load.refreshTvVideosForPath,
    switchTab: workspace.switchTab,
    triggerScan: workspace.triggerScan,
    reloadLibraryAfterScan: workspace.reloadLibraryAfterScan,
    refreshActiveTab: workspace.refreshActiveTab,
    loadMovieWorkspace: workspace.loadMovieWorkspace,
    loadTvWorkspace: workspace.loadTvWorkspace,
    selectMovieVideo: workspace.selectMovieVideo,
    selectTvVideo: workspace.selectTvVideo,
    selectTvDirectory: workspace.selectTvDirectory,
    setMoviePage: workspace.setMoviePage,
    setMoviePageSize: workspace.setMoviePageSize,
    setTvPage: workspace.setTvPage,
    setTvPageSize: workspace.setTvPageSize,
    setLogsPage: workspace.setLogsPage,
    setLogsAction: workspace.setLogsAction,
    setLogsDialogOpen: workspace.setLogsDialogOpen,
    setMovieSortBy: workspace.setMovieSortBy,
    toggleMovieSortOrder: workspace.toggleMovieSortOrder,
    setTvSeriesSortBy: workspace.setTvSeriesSortBy,
    toggleTvSeriesSortOrder: workspace.toggleTvSeriesSortOrder,
    uploadSubtitle: subtitles.uploadSubtitle,
    replaceSubtitle: subtitles.replaceSubtitle,
    convertSubtitleToAss: subtitles.convertSubtitleToAss,
    offsetSubtitleTiming: subtitles.offsetSubtitleTiming,
    removeSubtitle: subtitles.removeSubtitle,
    removeSubtitlesBatch: subtitles.removeSubtitlesBatch,
    previewSubtitle: subtitles.previewSubtitle,
    searchSubHDSubtitles: subtitles.searchSubHDSubtitles,
    searchSubHDSeasonPacks: subtitles.searchSubHDSeasonPacks,
    downloadSubHDSubtitle: subtitles.downloadSubHDSubtitle,
    prepareSubHDSeasonPack: subtitles.prepareSubHDSeasonPack,
    installSubHDSeasonPack: subtitles.installSubHDSeasonPack,
    loadTvBatchCandidates: subtitles.loadTvBatchCandidates,
    uploadBatchSubtitles: subtitles.uploadBatchSubtitles,
    refreshVideoAfterMutation: subtitles.refreshVideoAfterMutation,
    refreshSeriesVideos: subtitles.refreshSeriesVideos,
    setMovieQuery: workspace.setMovieQuery,
    setTvQuery: workspace.setTvQuery,
    setSelectedTvSeason: workspace.setSelectedTvSeason
  };
}
