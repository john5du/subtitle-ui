import { memo, useCallback, useState } from "react";

import Image from "next/image";
import { LogOut, RefreshCw } from "lucide-react";

import { APP_REPOSITORY_URL, APP_VERSION } from "@/lib/app-version";
import { useI18n } from "@/lib/i18n";
import type { TvSeriesSummary } from "@/lib/types";
import { emitToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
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
import { SpinnerIcon } from "../shared/pending-state";
import { UploadBlockingOverlay } from "../shared/upload-blocking-overlay";
import { TvSubtitleDrawer } from "../tv/tv-subtitle-drawer";
import { TvSeriesListPanel } from "../tv/tv-series-list-panel";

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
            versionInfo={dashboard.versionInfo}
            onSetLogsPage={dashboard.setLogsPage}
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

  const libraryItems = shell.navItems.filter((item) => item.group === "library");
  const systemItems = shell.navItems.filter((item) => item.group === "system");
  const isScanning = Boolean(dashboard.scanStatus?.running || shell.scanPending);

  return (
    <div className="relative flex h-full min-h-0 w-full min-w-0 flex-col bg-background lg:flex-row">
      {/* Mobile top navigation */}
      <header className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border/80 bg-sidebar/95 px-2.5 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-md lg:hidden">
        <a
          href={APP_REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          className="surface-transition ui-control focus-ring block h-9 w-9 shrink-0 rounded-lg bg-surface-subtle p-1.5"
          title={`Subtitle UI v${APP_VERSION}`}
          aria-label={t("sidebar.githubAria", { version: APP_VERSION })}
        >
          <Image src="/icon.svg" alt="" aria-hidden width={32} height={32} className="h-full w-full" />
        </a>
        <div
          role="tablist"
          aria-label={t("sidebar.nav")}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-1"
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
                  "ui-control focus-ring-inset surface-transition inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60",
                  active
                    ? "bg-selection text-selection-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                )}
                disabled={subtitleActions.uploading || model.dashboard.pending.tabSwitch}
                onClick={() => void shell.switchTab(item.key)}
              >
                <span className="flex h-4 w-4 items-center justify-center">{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={refreshDisabled}
          aria-label={refreshLabel}
          title={refreshLabel}
          onClick={() => void shell.refreshActiveTab()}
        >
          {shell.refreshPending ? <SpinnerIcon className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
        </Button>
        {showSignOut && onSignOut ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={signOutLabel}
            title={signOutLabel}
            onClick={openSignOutConfirm}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        ) : null}
      </header>

      {/* Desktop compact cinema icon rail with hover tooltips */}
      <aside className="relative z-30 hidden shrink-0 flex-col border-r border-border bg-sidebar lg:flex lg:h-full lg:w-[var(--sidebar-width-collapsed)]">
        <div className="flex h-16 shrink-0 items-center justify-center px-2">
          <a
            href={APP_REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            className="group surface-transition focus-ring relative flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 p-1.5 ring-1 ring-primary/25 hover:bg-primary/20"
            aria-label={t("sidebar.githubAria", { version: APP_VERSION })}
          >
            <Image src="/icon.svg" alt="" aria-hidden width={28} height={28} className="h-full w-full" />
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-[var(--shadow-menu)] transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
            >
              <span>Subtitle UI</span>
              <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{`v${APP_VERSION}`}</span>
            </span>
          </a>
        </div>

        <nav role="tablist" aria-label={t("sidebar.nav")} className="flex min-h-0 flex-1 flex-col items-center gap-4 px-2 py-4">
          {/* Library group */}
          <div className="flex w-full flex-col items-center gap-1.5">
            {libraryItems.map((item) => {
              const active = shell.activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={item.label}
                  className={cn(
                    "group ui-control focus-ring-inset surface-transition relative flex h-10 w-10 items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-60",
                    active
                      ? "bg-selection text-selection-foreground"
                      : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  )}
                  disabled={subtitleActions.uploading || model.dashboard.pending.tabSwitch}
                  onClick={() => void shell.switchTab(item.key)}
                >
                  {active ? (
                    <span className="absolute -left-2 top-2 bottom-2 w-1 rounded-r-full bg-primary" aria-hidden />
                  ) : null}
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">{item.icon}</span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-[var(--shadow-menu)] transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="h-px w-7 bg-border/70" aria-hidden />

          {/* System group */}
          <div className="flex w-full flex-col items-center gap-1.5">
            {systemItems.map((item) => {
              const active = shell.activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={item.label}
                  className={cn(
                    "group ui-control focus-ring-inset surface-transition relative flex h-10 w-10 items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-60",
                    active
                      ? "bg-selection text-selection-foreground"
                      : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  )}
                  disabled={subtitleActions.uploading || model.dashboard.pending.tabSwitch}
                  onClick={() => void shell.switchTab(item.key)}
                >
                  {active ? (
                    <span className="absolute -left-2 top-2 bottom-2 w-1 rounded-r-full bg-primary" aria-hidden />
                  ) : null}
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">{item.icon}</span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-[var(--shadow-menu)] transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Sidebar footer */}
        <div className="flex shrink-0 flex-col items-center gap-2 p-2.5 pb-3">
          <button
            type="button"
            onClick={() => void shell.switchTab("dashboard")}
            aria-label={isScanning ? t("dashboard.scanInProgress") : t("dashboard.scannerIdle")}
            className="group surface-transition focus-ring-inset relative flex h-9 w-9 items-center justify-center rounded-lg bg-surface-subtle/80 hover:bg-surface-hover"
          >
            <span
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-full",
                isScanning ? "animate-pulse bg-info" : "bg-success"
              )}
            />
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-[var(--shadow-menu)] transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
            >
              <span>{isScanning ? t("dashboard.scanInProgress") : t("dashboard.scannerIdle")}</span>
              {dashboard.scanStatus ? (
                <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                  {dashboard.scanStatus.videoCount}
                </span>
              ) : null}
            </span>
          </button>

          {showSignOut && onSignOut ? (
            <button
              type="button"
              aria-label={signOutLabel}
              onClick={openSignOutConfirm}
              className="group ui-control focus-ring-inset surface-transition relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium text-popover-foreground opacity-0 shadow-[var(--shadow-menu)] transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
              >
                {signOutLabel}
              </span>
            </button>
          ) : null}
        </div>
      </aside>

      {showSignOut && onSignOut ? (
        <AlertDialog open={signOutConfirmOpen} onOpenChange={setSignOutConfirmOpen}>
          <AlertDialogContent size="sm">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("auth.signOutConfirmTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("auth.signOutConfirmDescription")}</AlertDialogDescription>
            </AlertDialogHeader>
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
