import type { ActiveTab, Video } from "@/lib/types";
import { requestPayload } from "@/lib/subtitle-manager/api-client";
import { normalizeDirectoryScanResult, normalizeScanStatus } from "@/lib/subtitle-manager/normalizers";
import { normalizeForCompare, pickDefaultTvDirectory } from "@/lib/subtitle-manager/path-utils";
import {
  clampPage,
  clampPageSize,
  resolveTvInitialPath,
  resolveTvWorkspacePath
} from "@/lib/subtitle-manager/workspace-path";

import { DEFAULT_LOG_PAGE_SIZE, DEFAULT_PAGE_SIZE } from "./state";
import type { ControllerRuntime } from "./controller-runtime";
import type { LoadActions } from "./controller-load";
import type { MovieSortBy, TvSeriesSortBy } from "./types";

export function createWorkspaceActions(runtime: ControllerRuntime, load: LoadActions) {
  const {
    setters,
    beginLoadChannel,
    endLoadChannel,
    notifySuccess,
    notifyInfo,
    reportRequestError
  } = runtime;
  const {
    loadMovieVideos,
    loadVersionInfo,
    loadTvSeriesPage,
    requestTvVideosForPath,
    refreshTvVideosForPath,
    loadScanStatus,
    loadDirectoryScanResult,
    loadLogs
  } = load;

  async function clearLogs() {
    const action = (runtime.state.logsAction || "").trim();
    const resumeLogs = load.suspendLogs();
    beginLoadChannel("logs");
    let cleared = false;
    try {
      const params = new URLSearchParams();
      if (action) params.set("action", action);
      const query = params.toString();
      await requestPayload<unknown>(`/api/logs${query ? `?${query}` : ""}`, { method: "DELETE" });
      if (!action) {
        setters.setLogs([]);
        setters.setLogsPager({
          page: 1,
          pageSize: runtime.state.logsPager.pageSize || DEFAULT_LOG_PAGE_SIZE,
          total: 0,
          totalPages: 0
        });
        setters.setLogActions([]);
      }
      cleared = true;
    } catch (error) {
      reportRequestError("error.clearLogs", error);
      return false;
    } finally {
      resumeLogs();
      endLoadChannel("logs");
    }
    notifySuccess(runtime.t("toast.logsClearedTitle"));
    if (action) {
      await loadLogs({ page: 1, action });
    }
    return cleared;
  }

  async function switchTab(tab: ActiveTab) {
    setters.setPending((prev) => ({ ...prev, tabSwitch: true }));
    setters.setActiveTab(tab);

    try {
      if (tab === "dashboard") {
        const results = await Promise.all([
          loadScanStatus(),
          loadDirectoryScanResult(),
          loadVersionInfo(),
          loadLogs({ page: runtime.state.logsPager.page || 1 })
        ]);
        if (results.some((result) => result.status !== "success")) return;
        setters.setLoadedTabs((prev) => ({ ...prev, dashboard: true }));
        return;
      }

      if (tab === "settings") {
        if (!runtime.state.loadedTabs.settings) {
          const result = await loadVersionInfo();
          if (result.status !== "success") return;
          setters.setLoadedTabs((prev) => ({ ...prev, settings: true }));
        }
        return;
      }

      if (tab === "tv") {
        if (!runtime.state.loadedTabs.tv) {
          const defaultDir = runtime.state.directoryScan.generatedAt
            ? runtime.state.selectedTvDirPath
            : await loadDirectoryScanResult().then((result) => result.status === "success" ? result.data : "");
          const result = await loadTvSeriesPage({ page: runtime.state.tvSeriesPager.page || 1 });
          if (result.status !== "success") return;
          const seriesRows = result.data.items;
          const targetDir = resolveTvInitialPath({
            seriesRows,
            selectedPath: runtime.state.selectedTvDirPath,
            defaultDir,
            tvRoot: runtime.state.directoryScan.tvRoot
          });

          if (targetDir) {
            setters.setSelectedTvDirPath(targetDir);
          } else {
            setters.setTvEpisodes([]);
            setters.setTvEpisodesPath("");
          }

          setters.setLoadedTabs((prev) => ({ ...prev, tv: true }));
        }
        return;
      }

      const result = await loadMovieVideos({ page: runtime.selectors.moviePager.page || 1 });
      if (result.status !== "success") return;
      setters.setLoadedTabs((prev) => ({ ...prev, movie: true }));
    } finally {
      setters.setPending((prev) => ({ ...prev, tabSwitch: false }));
    }
  }

  async function reloadLibraryAfterScan() {
    const targetDir =
      runtime.selectors.selectedTvSeries?.path ||
      runtime.state.selectedTvDirPath ||
      runtime.state.tvEpisodesPath ||
      runtime.selectors.tvRootPath ||
      "";
    await Promise.all([
      loadMovieVideos({ force: true }),
      loadTvSeriesPage({ force: true }),
      refreshTvVideosForPath(targetDir),
      loadLogs(),
      loadScanStatus({ quiet: true }),
      loadDirectoryScanResult({ preserveSelection: true, force: true })
    ]);
  }

  async function triggerScan() {
    setters.setPending((prev) => ({ ...prev, scan: true }));

    try {
      const discoveredPayload = await requestPayload<unknown>("/api/scan/directories", { method: "POST" });
      const discovered = normalizeDirectoryScanResult(discoveredPayload);
      setters.setDirectoryScan(discovered);

      const defaultDir = pickDefaultTvDirectory(discovered);
      if (defaultDir) {
        setters.setSelectedTvDirPath(defaultDir);
      }

      const payload = {
        movieDirs: discovered.movie.map((item) => item.path),
        tvDirs: discovered.tv.map((item) => item.path)
      };

      const statusPayload = await requestPayload<unknown>("/api/scan/files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const normalizedStatus = normalizeScanStatus(statusPayload);
      setters.setScanStatus(normalizedStatus);

      const scanError = normalizedStatus?.error?.trim();
      if (scanError) {
        reportRequestError("error.scanFailed", new Error(scanError));
        return;
      }

      await reloadLibraryAfterScan();

      const warningCount = discovered.errors.length;
      const videoCount = normalizedStatus?.videoCount ?? 0;
      if (warningCount > 0) {
        notifyInfo(
          runtime.t("toast.scanWarningsTitle"),
          runtime.t("toast.scanWarningsDetail", { count: videoCount, warnings: warningCount })
        );
      } else {
        notifySuccess(runtime.t("toast.scanSuccessMessage", { count: videoCount }));
      }
    } catch (error) {
      reportRequestError("error.scanFailed", error);
    } finally {
      setters.setPending((prev) => ({ ...prev, scan: false }));
    }
  }

  let refreshGeneration = 0;

  async function refreshActiveTab() {
    const generation = ++refreshGeneration;
    const tab = runtime.state.activeTab;
    setters.setPending((prev) => ({ ...prev, refreshTab: tab }));
    try {
      if (tab === "dashboard") {
        const results = await Promise.all([
          loadScanStatus(),
          loadDirectoryScanResult(),
          loadVersionInfo(),
          loadLogs({ page: runtime.state.logsPager.page || 1 })
        ]);
        if (generation !== refreshGeneration) return;
        if (results.some((result) => result.status !== "success")) return;
        notifySuccess(runtime.t("toast.dashboardRefreshedTitle"));
        return;
      }

      if (tab === "settings") {
        const result = await loadVersionInfo();
        if (generation !== refreshGeneration) return;
        if (result.status === "success") notifySuccess(runtime.t("toast.settingsRefreshedTitle"));
        return;
      }

      if (tab === "tv") {
        const targetDir =
          runtime.selectors.selectedTvSeries?.path ||
          runtime.state.selectedTvDirPath ||
          runtime.selectors.tvRootPath ||
          runtime.state.directoryScan.tvRoot ||
          "";
        const results = await Promise.all([
          loadTvSeriesPage({ page: runtime.state.tvSeriesPager.page || 1, force: true }),
          refreshTvVideosForPath(targetDir)
        ]);
        if (generation !== refreshGeneration) return;
        if (results.some((result) => result.status !== "success")) return;
        notifySuccess(runtime.t("toast.tvRefreshedTitle"));
        return;
      }

      const result = await loadMovieVideos({ page: runtime.selectors.moviePager.page || 1, force: true });
      if (generation !== refreshGeneration) return;
      if (result.status === "success") notifySuccess(runtime.t("toast.movieRefreshedTitle"));
    } finally {
      if (generation === refreshGeneration) {
        setters.setPending((prev) => ({ ...prev, refreshTab: null }));
      }
    }
  }

  async function loadMovieWorkspace() {
    return;
  }

  async function loadTvWorkspace(seriesPath = "") {
    const state = runtime.state;
    const selectors = runtime.selectors;
    const selectedPath = resolveTvWorkspacePath({
      seriesRows: state.tvSeriesRows,
      requestedPath: seriesPath,
      selectedSeriesPath: selectors.selectedTvSeries?.path,
      selectedPath: state.selectedTvDirPath,
      tvRootPath: selectors.tvRootPath,
      tvRoot: state.directoryScan.tvRoot
    });

    if (!selectedPath) {
      return [];
    }

    setters.setSelectedTvDirPath(selectedPath);
    const result = await requestTvVideosForPath(selectedPath);
    return result.status === "success" ? result.data : [];
  }

  function setMoviePage(nextPage: number) {
    const page = clampPage(nextPage, runtime.selectors.moviePager.totalPages || 1, runtime.selectors.moviePager.page);
    if (page == null) {
      return;
    }
    void loadMovieVideos({ page });
  }

  function setMoviePageSize(pageSize: number) {
    const current = runtime.state.moviePager.pageSize || DEFAULT_PAGE_SIZE;
    const next = clampPageSize(pageSize, current);
    if (next == null) {
      return;
    }
    setters.setMoviePager((prev) => ({
      ...prev,
      page: 1,
      pageSize: next
    }));
    void loadMovieVideos({ page: 1, pageSize: next, force: true, quiet: true });
  }

  function setTvPage(nextPage: number) {
    const page = clampPage(nextPage, runtime.selectors.tvPager.totalPages || 1, runtime.selectors.tvPager.page);
    if (page == null) {
      return;
    }
    void loadTvSeriesPage({ page });
  }

  function setTvPageSize(pageSize: number) {
    const current = runtime.state.tvSeriesPager.pageSize || DEFAULT_PAGE_SIZE;
    const next = clampPageSize(pageSize, current);
    if (next == null) {
      return;
    }
    setters.setTvSeriesPager((prev) => ({
      ...prev,
      page: 1,
      pageSize: next
    }));
    void loadTvSeriesPage({ page: 1, pageSize: next, force: true, quiet: true });
  }

  function setLogsPage(nextPage: number) {
    const page = clampPage(nextPage, runtime.state.logsPager.totalPages || 1, runtime.state.logsPager.page);
    if (page == null) {
      return;
    }
    void loadLogs({ page });
  }

  function setLogsAction(action: string) {
    const next = action.trim();
    if (next === (runtime.state.logsAction || "")) {
      return;
    }
    setters.setLogsAction(next);
    void loadLogs({ page: 1, action: next });
  }

  function setLogsDialogOpen(open: boolean) {
    runtime.refs.logsDialogOpenRef.current = open;
  }

  function setMovieSortBy(value: MovieSortBy) {
    setters.setMovieSortBy(value);
  }

  function toggleMovieSortOrder() {
    setters.setMovieSortOrder((prev) => (prev === "desc" ? "asc" : "desc"));
  }

  function setTvSeriesSortBy(value: TvSeriesSortBy) {
    setters.setTvSeriesSortBy(value);
  }

  function toggleTvSeriesSortOrder() {
    setters.setTvSeriesSortOrder((prev) => (prev === "desc" ? "asc" : "desc"));
  }

  function selectMovieVideo(video: Video) {
    setters.setSelectedVideoIdByType((prev) => (prev.movie === video.id ? prev : { ...prev, movie: video.id }));
  }

  function selectTvVideo(video: Video) {
    setters.setSelectedVideoIdByType((prev) => (prev.tv === video.id ? prev : { ...prev, tv: video.id }));
  }

  function selectTvDirectory(path: string) {
    const nextNorm = normalizeForCompare(path);
    const currentNorm = normalizeForCompare(runtime.state.selectedTvDirPath);

    if (nextNorm === currentNorm) {
      return;
    }

    setters.setSelectedTvDirPath(path);
    setters.setSelectedTvSeason("");
    setters.setSelectedVideoIdByType((prev) => (prev.tv ? { ...prev, tv: "" } : prev));
  }

  function setMovieQuery(value: string) {
    setters.setQueryByType((prev) => (prev.movie === value ? prev : { ...prev, movie: value }));
  }

  function setTvQuery(value: string) {
    setters.setQueryByType((prev) => (prev.tv === value ? prev : { ...prev, tv: value }));
  }

  function setSelectedTvSeason(value: string) {
    setters.setSelectedTvSeason((prev) => (prev === value ? prev : value));
  }

  return {
    clearLogs,
    switchTab,
    triggerScan,
    reloadLibraryAfterScan,
    refreshActiveTab,
    loadMovieWorkspace,
    loadTvWorkspace,
    setMoviePage,
    setMoviePageSize,
    setTvPage,
    setTvPageSize,
    setLogsPage,
    setLogsAction,
    setLogsDialogOpen,
    setMovieSortBy,
    toggleMovieSortOrder,
    setTvSeriesSortBy,
    toggleTvSeriesSortOrder,
    selectMovieVideo,
    selectTvVideo,
    selectTvDirectory,
    setMovieQuery,
    setTvQuery,
    setSelectedTvSeason
  };
}

export type WorkspaceActions = ReturnType<typeof createWorkspaceActions>;
