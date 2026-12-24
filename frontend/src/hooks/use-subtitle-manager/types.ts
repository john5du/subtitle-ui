
import type {
  ActiveTab,
  BatchSubtitleDeleteItem,
  BatchSubtitleUploadItem,
  BatchSubtitleUploadResult,
  DirectoryScanResult,
  MediaType,
  OperationLog,
  Pager,
  ScanStatus,
  SubHDDownloadOptions,
  SubHDSearchPage,
  SubHDSeasonInstallOptions,
  SubHDSeasonPacksResult,
  SubHDSeasonPrepareOptions,
  SubHDSeasonPrepareResult,
  Subtitle,
  SubtitleReplaceOptions,
  SubtitleSourceEncoding,
  SubtitleUploadOptions,
  TvSeasonOption,
  TvSeriesSummary,
  UiPendingState,
  VersionInfo,
  Video
} from "@/lib/types";
import type { LocalizedText } from "@/lib/subtitle-manager/messages";
import type { LoadActions } from "./controller-load";

export type Updater<T> = T | ((prev: T) => T);
export type SortOrder = "asc" | "desc";
export type MovieSortBy = "year" | "releaseDate" | "title" | "updatedAt" | "subtitleCount";
export type TvSeriesSortBy = "year" | "airDate" | "title" | "updatedAt" | "videoCount" | "noSubtitleCount";
export type LoadChannel = "movieList" | "tvSeriesList" | "tvEpisodes" | "logs";

export interface SubtitleManagerState {
  activeTab: ActiveTab;
  movieVideos: Video[];
  selectedVideoIdByType: Record<MediaType, string>;
  tvEpisodes: Video[];
  tvEpisodesPath: string;
  tvVideosRequestedPath: string;
  selectedTvDirPath: string;
  selectedTvSeason: string;
  tvSeriesRows: TvSeriesSummary[];
  tvSeriesPager: Pager;
  queryByType: Record<MediaType, string>;
  moviePager: Pager;
  movieSortBy: MovieSortBy;
  movieSortOrder: SortOrder;
  tvSeriesSortBy: TvSeriesSortBy;
  tvSeriesSortOrder: SortOrder;
  pending: UiPendingState;
  uploading: boolean;
  uploadingMessageState: LocalizedText;
  scanStatus: ScanStatus | null;
  logs: OperationLog[];
  logsPager: Pager;
  logsAction: string;
  logActions: string[];
  directoryScan: DirectoryScanResult;
  versionInfo: VersionInfo | null;
  loadedTabs: Record<ActiveTab, boolean>;
}

export interface SubtitleManagerRefs {
  pendingUploadsRef: { current: number };
  pendingLoadChannelsRef: { current: Record<LoadChannel, number> };
  logsDialogOpenRef: { current: boolean };
}

export interface SubtitleManagerSetters {
  setActiveTab: (value: Updater<ActiveTab>) => void;
  setMovieVideos: (value: Updater<Video[]>) => void;
  patchMovieVideo: (video: Video) => void;
  setSelectedVideoIdByType: (value: Updater<Record<MediaType, string>>) => void;
  setTvEpisodes: (value: Updater<Video[]>) => void;
  patchTvEpisode: (video: Video) => void;
  setTvEpisodesPath: (value: Updater<string>) => void;
  setTvVideosRequestedPath: (value: Updater<string>) => void;
  setSelectedTvDirPath: (value: Updater<string>) => void;
  setSelectedTvSeason: (value: Updater<string>) => void;
  setTvSeriesRows: (value: Updater<TvSeriesSummary[]>) => void;
  setTvSeriesPager: (value: Updater<Pager>) => void;
  setQueryByType: (value: Updater<Record<MediaType, string>>) => void;
  setMoviePager: (value: Updater<Pager>) => void;
  setMovieSortBy: (value: Updater<MovieSortBy>) => void;
  setMovieSortOrder: (value: Updater<SortOrder>) => void;
  setTvSeriesSortBy: (value: Updater<TvSeriesSortBy>) => void;
  setTvSeriesSortOrder: (value: Updater<SortOrder>) => void;
  setPending: (value: Updater<UiPendingState>) => void;
  setUploading: (value: Updater<boolean>) => void;
  setUploadingMessageState: (value: Updater<LocalizedText>) => void;
  setScanStatus: (value: Updater<ScanStatus | null>) => void;
  setLogs: (value: Updater<OperationLog[]>) => void;
  setLogsPager: (value: Updater<Pager>) => void;
  setLogsAction: (value: Updater<string>) => void;
  setLogActions: (value: Updater<string[]>) => void;
  setDirectoryScan: (value: Updater<DirectoryScanResult>) => void;
  setVersionInfo: (value: Updater<VersionInfo | null>) => void;
  setLoadedTabs: (value: Updater<Record<ActiveTab, boolean>>) => void;
}

export interface SubtitleManagerStateApi {
  state: SubtitleManagerState;
  getState: () => SubtitleManagerState;
  setters: SubtitleManagerSetters;
  refs: SubtitleManagerRefs;
}

export interface SubtitleManagerSelectors {
  movieVideos: Video[];
  moviePager: Pager;
  tvPager: Pager;
  tvRootPath: string;
  selectedTvSeries: TvSeriesSummary | null;
  selectedTvSeriesVideos: Video[];
  tvSeasonOptions: TvSeasonOption[];
  sortedTvVideos: Video[];
  selectedMovie: Video | null;
  selectedTvVideo: Video | null;
  showTvScanPrompt: boolean;
}

export interface SubtitleManagerCore {
  activeTab: ActiveTab;
  pending: UiPendingState;
  uploading: boolean;
  uploadingMessage: string;
  formatTime: (value: string | undefined | null) => string;
}

export interface SubtitleManagerDashboardDomain {
  scanStatus: ScanStatus | null;
  directoryScan: DirectoryScanResult;
  logs: OperationLog[];
  logsPager: Pager;
  logsAction: string;
  logActions: string[];
  versionInfo: VersionInfo | null;
  setLogsPage: (nextPage: number) => void;
  setLogsAction: (action: string) => void;
  refreshLogs: (page?: number) => Promise<void>;
  clearLogs: () => Promise<boolean>;
  setLogsDialogOpen: (open: boolean) => void;
}

export interface SubtitleManagerMovieDomain {
  query: string;
  setQuery: (value: string) => void;
  videos: Video[];
  pager: Pager;
  sortBy: MovieSortBy;
  sortOrder: SortOrder;
  selectedVideo: Video | null;
  selectedVideoId: string;
  selectVideo: (video: Video) => void;
  setPage: (nextPage: number) => void;
  setPageSize: (pageSize: number) => void;
  setSortBy: (value: MovieSortBy) => void;
  toggleSortOrder: () => void;
}

export interface SubtitleManagerTvDomain {
  query: string;
  setQuery: (value: string) => void;
  rows: TvSeriesSummary[];
  pager: Pager;
  sortBy: TvSeriesSortBy;
  sortOrder: SortOrder;
  selectedSeries: TvSeriesSummary | null;
  selectedSeason: string;
  seasonOptions: TvSeasonOption[];
  videos: Video[];
  seriesVideos: Video[];
  selectedVideo: Video | null;
  selectedVideoId: string;
  showScanPrompt: boolean;
  selectSeries: (path: string) => void;
  selectVideo: (video: Video) => void;
  setSelectedSeason: (value: string) => void;
  setPage: (nextPage: number) => void;
  setPageSize: (pageSize: number) => void;
  setSortBy: (value: TvSeriesSortBy) => void;
  toggleSortOrder: () => void;
  loadWorkspace: (seriesPath?: string) => Promise<Video[]>;
  loadBatchCandidates: () => Promise<Video[]>;
}

export interface SubtitleManagerActions {
  switchTab: (tab: ActiveTab) => Promise<void>;
  triggerScan: () => Promise<void>;
  refreshActiveTab: () => Promise<void>;
  uploadSubtitle: (video: Video, file: File, label: string, options?: SubtitleUploadOptions) => Promise<boolean>;
  replaceSubtitle: (
    video: Video,
    subtitle: Subtitle,
    file: File,
    options?: SubtitleReplaceOptions
  ) => Promise<boolean>;
  convertSubtitleToAss: (video: Video, subtitle: Subtitle, sourceEncoding?: SubtitleSourceEncoding) => Promise<boolean>;
  offsetSubtitleTiming: (video: Video, subtitle: Subtitle, offsetMs: number) => Promise<boolean>;
  removeSubtitle: (video: Video, subtitle: Subtitle) => Promise<boolean>;
  removeSubtitlesBatch: (items: BatchSubtitleDeleteItem[]) => Promise<BatchSubtitleUploadResult>;
  previewSubtitle: (video: Video, subtitle: Subtitle) => Promise<ArrayBuffer>;
  searchSubHDSubtitles: (video: Video, opts?: { query?: string; page?: number; providerId?: string }) => Promise<SubHDSearchPage>;
  searchSubHDSeasonPacks: (video: Video, opts?: { query?: string; season?: number; providerId?: string }) => Promise<SubHDSeasonPacksResult>;
  downloadSubHDSubtitle: (video: Video, sid: string, options?: SubHDDownloadOptions) => Promise<boolean>;
  uploadBatchSubtitles: (items: BatchSubtitleUploadItem[]) => Promise<BatchSubtitleUploadResult>;
  prepareSubHDSeasonPack: (options: SubHDSeasonPrepareOptions) => Promise<SubHDSeasonPrepareResult>;
  installSubHDSeasonPack: (options: SubHDSeasonInstallOptions) => Promise<BatchSubtitleUploadResult>;
  refreshVideoAfterMutation: (video: Video) => Promise<void>;
  refreshSeriesVideos: (seriesPath: string) => Promise<void>;
}

export interface SubtitleManagerResult {
  core: SubtitleManagerCore;
  dashboard: SubtitleManagerDashboardDomain;
  movie: SubtitleManagerMovieDomain;
  tv: SubtitleManagerTvDomain;
  actions: SubtitleManagerActions;
}

export interface SubtitleManagerController extends SubtitleManagerActions,
  Pick<LoadActions, "loadVersionInfo" | "loadScanStatus" | "loadDirectoryScanResult" | "loadLogs" | "loadMovieVideos" | "loadTvSeriesPage" | "refreshTvVideosForPath"> {
  reloadLibraryAfterScan: () => Promise<void>;
  cancelLoads: () => void;
  finishBootstrapping: () => void;
  clearLogs: () => Promise<boolean>;
  loadTvWorkspace: (seriesPath?: string) => Promise<Video[]>;
  selectMovieVideo: (video: Video) => void;
  selectTvVideo: (video: Video) => void;
  selectTvDirectory: (path: string) => void;
  setMoviePage: (nextPage: number) => void;
  setMoviePageSize: (pageSize: number) => void;
  setTvPage: (nextPage: number) => void;
  setTvPageSize: (pageSize: number) => void;
  setLogsPage: (nextPage: number) => void;
  setLogsAction: (action: string) => void;
  setLogsDialogOpen: (open: boolean) => void;
  setMovieSortBy: (value: MovieSortBy) => void;
  toggleMovieSortOrder: () => void;
  setTvSeriesSortBy: (value: TvSeriesSortBy) => void;
  toggleTvSeriesSortOrder: () => void;
  loadTvBatchCandidates: () => Promise<Video[]>;
  setMovieQuery: (value: string) => void;
  setTvQuery: (value: string) => void;
  setSelectedTvSeason: (value: string) => void;
}
