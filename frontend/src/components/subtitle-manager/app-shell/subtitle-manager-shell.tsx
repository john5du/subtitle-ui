import { memo, useCallback, useState } from "react";

import Image from "next/image";
import { Contrast, LogOut, Monitor, Moon, Sun } from "lucide-react";

import { APP_REPOSITORY_URL, APP_VERSION } from "@/lib/app-version";
import { useI18n } from "@/lib/i18n";
import { useTheme, type ThemePreference } from "@/lib/theme";
import type { TvSeriesSummary } from "@/lib/types";
import { emitToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogBody,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

import type { SubtitleManagerScreenModel } from "../hooks/use-subtitle-manager-screen-model";
import { DashboardPanel } from "../dashboard/dashboard-panel";
import { SettingsPanel } from "../settings/settings-panel";
import { MovieListPanel } from "../movie/movie-list-panel";
import { MovieSubtitleDrawer } from "../movie/movie-subtitle-drawer";
import { UploadBlockingOverlay } from "../shared/upload-blocking-overlay";
import { TvSubtitleDrawer } from "../tv/tv-subtitle-drawer";
import { TvSeriesListPanel } from "../tv/tv-series-list-panel";

const THEME_CYCLE: ThemePreference[] = ["system", "light", "dark", "oled"];

function TopBarThemeButton() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();

  const currentLabel =
    theme === "light"
      ? t("theme.light")
      : theme === "dark"
        ? t("theme.dark")
        : theme === "oled"
          ? t("theme.oled")
          : t("theme.system");

  const nextTheme = THEME_CYCLE[(THEME_CYCLE.indexOf(theme) + 1) % THEME_CYCLE.length];
  const titleText = `${t("sidebar.changeTheme")}: ${currentLabel}`;

  const icon =
    theme === "light" ? (
      <Sun className="h-4 w-4" />
    ) : theme === "dark" ? (
      <Moon className="h-4 w-4" />
    ) : theme === "oled" ? (
      <Contrast className="h-4 w-4" />
    ) : (
      <Monitor className="h-4 w-4" />
    );

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
      onClick={() => setTheme(nextTheme)}
      aria-label={titleText}
      title={titleText}
    >
      {icon}
      <span className="hidden xl:inline">{currentLabel}</span>
    </Button>
  );
}

const ActiveWorkspace = memo(function ActiveWorkspace({
  shell,
  dashboard,
  movie,
  tv,
  subtitleActions,
  dialogs,
  refreshDisabled,
  refreshLabel,
  movieEmptyText
}: {
  shell: SubtitleManagerScreenModel["shell"];
  dashboard: SubtitleManagerScreenModel["dashboard"];
  movie: SubtitleManagerScreenModel["movie"];
  tv: SubtitleManagerScreenModel["tv"];
  subtitleActions: SubtitleManagerScreenModel["subtitleActions"];
  dialogs: SubtitleManagerScreenModel["dialogs"];
  refreshDisabled: boolean;
  refreshLabel: string;
  movieEmptyText: string;
}) {
  const { t } = useI18n();

  const notifyUploadInProgress = useCallback(() => {
    emitToast({
      level: "info",
      message: t("toast.uploadInProgressTitle")
    });
  }, [t]);

  const openTvManagerForRow = useCallback(
    (series: TvSeriesSummary) => {
      tv.openManagerForSeries(series.path);
    },
    [tv]
  );

  const {
    movieDetailsRef,
    movieManagerOpen,
    setMovieManagerOpen,
    tvDrawerOpen,
    setTvDrawerOpen,
    tvDrawerMode,
    setTvDrawerMode,
    loadTvWorkspaceOnDemand,
    loadTvBatchCandidates,
    uploadBatchSubtitles,
    removeSubtitlesBatch,
    searchSubHDSeasonPacks,
    prepareSubHDSeasonPack,
    installSubHDSeasonPack
  } = dialogs;

  const closeMovieDetail = useCallback(() => {
    if (subtitleActions.uploading) {
      notifyUploadInProgress();
      return;
    }
    setMovieManagerOpen(false);
  }, [setMovieManagerOpen, notifyUploadInProgress, subtitleActions.uploading]);

  const closeTvDetail = useCallback(() => {
    if (subtitleActions.uploading) {
      notifyUploadInProgress();
      return;
    }
    setTvDrawerOpen(false);
  }, [setTvDrawerOpen, notifyUploadInProgress, subtitleActions.uploading]);

  const handleTvDrawerModeChange = useCallback(
    (mode: typeof tvDrawerMode) => {
      setTvDrawerMode(mode);
      if (mode === "batch") {
        void loadTvBatchCandidates();
        return;
      }
      void loadTvWorkspaceOnDemand();
    },
    [setTvDrawerMode, loadTvBatchCandidates, loadTvWorkspaceOnDemand]
  );

  const showMovieDetail = shell.activeTab === "movie" && movieManagerOpen;
  const showTvDetail = shell.activeTab === "tv" && tvDrawerOpen;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {shell.activeTab === "dashboard" && (
        <div className="min-h-0 flex-1 lg:h-full">
          <DashboardPanel
            scanStatus={dashboard.scanStatus}
            directoryScan={dashboard.directoryScan}
            pending={dashboard.pending}
            operationLocked={shell.operationLocked}
            scanPending={dashboard.pending.scan}
            triggerScan={shell.triggerScan}
            logs={dashboard.logs}
            logsPager={dashboard.logsPager}
            logsAction={dashboard.logsAction}
            logActions={dashboard.logActions}
            onSetLogsPage={dashboard.setLogsPage}
            onSetLogsAction={dashboard.setLogsAction}
            onRefreshLogs={dashboard.refreshLogs}
            onClearLogs={dashboard.clearLogs}
            onLogsDialogOpenChange={dashboard.setLogsDialogOpen}
            formatTime={dashboard.formatTime}
          />
        </div>
      )}

      {shell.activeTab === "settings" && (
        <div className="min-h-0 flex-1 lg:h-full">
          <SettingsPanel versionInfo={dashboard.versionInfo} />
        </div>
      )}

      {shell.activeTab === "movie" && (
        <>
          <div className={cn("min-h-[var(--panel-min-h)] flex-1 lg:h-full", showMovieDetail && "hidden")}>
            <MovieListPanel
              query={movie.query}
              onQueryChange={movie.setQuery}
              videos={movie.videos}
              pager={movie.pager}
              sortBy={movie.sortBy}
              sortOrder={movie.sortOrder}
              onSortByChange={movie.setSortBy}
              onToggleSortOrder={movie.toggleSortOrder}
              onSetPage={movie.setPage}
              onPageSizeChange={movie.setPageSize}
              onOpenManager={movie.openManager}
              operationLocked={shell.operationLocked}
              onRefresh={shell.refreshActiveTab}
              refreshing={shell.refreshPending}
              refreshDisabled={refreshDisabled}
              refreshLabel={refreshLabel}
              pending={movie.pending}
            />
          </div>
          {showMovieDetail ? (
            <div className="flex min-h-0 flex-1 flex-col animate-fade-in-fast lg:h-full">
              <MovieSubtitleDrawer
                ref={movieDetailsRef}
                selectedVideo={movie.selectedVideo}
                emptyText={movieEmptyText}
                onBack={closeMovieDetail}
                onUpload={subtitleActions.uploadSubtitle}
                onReplace={subtitleActions.replaceSubtitle}
                onConvertSubtitle={subtitleActions.convertSubtitleToAss}
                onOffsetSubtitle={subtitleActions.offsetSubtitleTiming}
                onRemove={subtitleActions.removeSubtitle}
                onPreviewSubtitle={subtitleActions.previewSubtitle}
                onSearchSubHD={subtitleActions.searchSubHDSubtitles}
                onDownloadSubHD={subtitleActions.downloadSubHDSubtitle}
                onRefreshVideo={subtitleActions.refreshVideoAfterMutation}
                formatTime={subtitleActions.formatTime}
                busy={subtitleActions.operationLocked}
                uploading={subtitleActions.uploading}
                uploadingMessage={subtitleActions.uploadingMessage}
                subtitleAction={subtitleActions.subtitleAction}
              />
            </div>
          ) : null}
        </>
      )}

      {shell.activeTab === "tv" && (
        <>
          <div className={cn("min-h-[var(--panel-min-h)] flex-1 lg:h-full", showTvDetail && "hidden")}>
            <TvSeriesListPanel
              query={tv.query}
              onQueryChange={tv.setQuery}
              rows={tv.rows}
              pager={tv.pager}
              sortBy={tv.sortBy}
              sortOrder={tv.sortOrder}
              onSortByChange={tv.setSortBy}
              onToggleSortOrder={tv.toggleSortOrder}
              onSetPage={tv.setPage}
              onPageSizeChange={tv.setPageSize}
              onOpenManager={openTvManagerForRow}
              operationLocked={shell.operationLocked}
              onRefresh={shell.refreshActiveTab}
              refreshing={shell.refreshPending}
              refreshDisabled={refreshDisabled}
              refreshLabel={refreshLabel}
              showScanPrompt={tv.showScanPrompt}
              onTriggerScan={shell.triggerScan}
              loading={tv.scanLoading}
              pending={tv.pendingList}
            />
          </div>
          {showTvDetail ? (
            <div className="flex min-h-0 flex-1 flex-col animate-fade-in-fast lg:h-full">
              <TvSubtitleDrawer
                selectedSeries={tv.selectedSeries}
                selectedSeason={tv.selectedSeason}
                seasonOptions={tv.seasonOptions}
                videos={tv.videos}
                seriesVideos={tv.seriesVideos}
                selectedVideo={tv.selectedVideo}
                selectedVideoId={tv.selectedVideoId}
                onSelectVideo={tv.selectVideo}
                onSeasonChange={tv.setSelectedSeason}
                onBack={closeTvDetail}
                onUpload={subtitleActions.uploadSubtitle}
                onReplace={subtitleActions.replaceSubtitle}
                onConvertSubtitle={subtitleActions.convertSubtitleToAss}
                onOffsetSubtitle={subtitleActions.offsetSubtitleTiming}
                onRemove={subtitleActions.removeSubtitle}
                onPreviewSubtitle={subtitleActions.previewSubtitle}
                onSearchSubHD={subtitleActions.searchSubHDSubtitles}
                onDownloadSubHD={subtitleActions.downloadSubHDSubtitle}
                formatTime={subtitleActions.formatTime}
                busy={subtitleActions.operationLocked}
                uploading={subtitleActions.uploading}
                uploadingMessage={subtitleActions.uploadingMessage}
                episodesPending={tv.episodesPending}
                subtitleAction={subtitleActions.subtitleAction}
                drawerMode={tvDrawerMode}
                onModeChange={handleTvDrawerModeChange}
                onLoadBatchCandidates={loadTvBatchCandidates}
                onUploadBatch={uploadBatchSubtitles}
                onDeleteBatch={removeSubtitlesBatch}
                onSearchSubHDSeasonPacks={searchSubHDSeasonPacks}
                onPrepareSubHDSeason={prepareSubHDSeasonPack}
                onInstallSubHDSeason={installSubHDSeasonPack}
                onRefreshVideo={subtitleActions.refreshVideoAfterMutation}
                onRefreshSeriesVideos={subtitleActions.refreshSeriesVideos}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
});

ActiveWorkspace.displayName = "ActiveWorkspace";

export function SubtitleManagerShell({
  model,
  showSignOut = false,
  onSignOut
}: {
  model: SubtitleManagerScreenModel;
  showSignOut?: boolean;
  onSignOut?: () => void;
}) {
  const { t } = useI18n();
  const { shell, dashboard, movie, tv, subtitleActions, dialogs } = model;
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const activeTabLabel = shell.navItems.find((item) => item.key === shell.activeTab)?.label ?? shell.activeTab;
  const signOutLabel = t("auth.signOut");
  const refreshDisabled = shell.operationLocked;
  const refreshLabel = shell.refreshPending
    ? t("sidebar.refreshingTab", { tab: activeTabLabel })
    : t("sidebar.refreshTab", { tab: activeTabLabel });
  const openSignOutConfirm = useCallback(() => setSignOutConfirmOpen(true), []);
  const confirmSignOut = useCallback(() => {
    setSignOutConfirmOpen(false);
    onSignOut?.();
  }, [onSignOut]);


  return (
    <div className="relative flex h-full min-h-0 w-full min-w-0 flex-col bg-background">
      {/* Unified Cinema Top Navigation Bar */}
      <header className="relative z-30 shrink-0 bg-sidebar/85 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-xl sm:px-6 lg:py-0">
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 lg:h-14 lg:flex-nowrap">
          {/* Left: Brand */}
          <a
            href={APP_REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            className="surface-transition focus-ring flex shrink-0 items-center gap-2.5 rounded-lg p-1 text-foreground hover:opacity-90"
            title={`Subtitle UI v${APP_VERSION}`}
            aria-label={t("sidebar.githubAria", { version: APP_VERSION })}
          >
            <Image src="/icon.svg" alt="" aria-hidden width={32} height={32} className="h-8 w-8 shrink-0" />
            <span className="hidden items-center gap-2 sm:inline-flex">
              <span className="text-sm font-semibold tracking-tight text-foreground">Subtitle UI</span>
              <span className="rounded-full border border-border bg-surface-subtle/80 px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted-foreground tabular-nums">
                {`v${APP_VERSION}`}
              </span>
            </span>
          </a>

          {/* Center: Main Navigation Pills */}
          <nav
            role="tablist"
            aria-label={t("sidebar.nav")}
            className="order-3 flex w-full items-center justify-start gap-1 overflow-x-auto pb-0.5 sm:order-none sm:w-auto sm:justify-center sm:pb-0"
          >
            {shell.navItems.map((item) => {
              const active = shell.activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={item.label}
                  className={cn(
                    "ui-control focus-ring-inset surface-transition inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60",
                    active
                      ? "bg-selection text-selection-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  )}
                  disabled={subtitleActions.uploading || model.dashboard.pending.tabSwitch}
                  onClick={() => void shell.switchTab(item.key)}
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Theme switcher + Sign out */}
          <div className="flex shrink-0 items-center gap-1.5">
            <TopBarThemeButton />

            {showSignOut && onSignOut ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-8 w-8 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                aria-label={signOutLabel}
                title={signOutLabel}
                onClick={openSignOutConfirm}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      {showSignOut && onSignOut ? (
        <AlertDialog open={signOutConfirmOpen} onOpenChange={setSignOutConfirmOpen}>
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
                  <LogOut className="h-4 w-4" aria-hidden />
                </span>
                <AlertDialogTitle>{t("auth.signOutConfirmTitle")}</AlertDialogTitle>
              </div>
            </AlertDialogHeader>
            <AlertDialogBody>
              <AlertDialogDescription>{t("auth.signOutConfirmDescription")}</AlertDialogDescription>
            </AlertDialogBody>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={confirmSignOut}>{t("auth.signOut")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}

      <div className="min-h-0 min-w-0 flex-1 lg:flex lg:h-full lg:flex-col">
        <ActiveWorkspace
          shell={shell}
          dashboard={dashboard}
          movie={movie}
          tv={tv}
          subtitleActions={subtitleActions}
          dialogs={dialogs}
          refreshDisabled={refreshDisabled}
          refreshLabel={refreshLabel}
          movieEmptyText={t("details.movieEmpty")}
        />
      </div>

      {subtitleActions.uploading && <UploadBlockingOverlay message={subtitleActions.uploadingMessage} />}
    </div>
  );
}
