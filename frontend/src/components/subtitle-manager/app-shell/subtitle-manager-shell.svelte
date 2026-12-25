<script lang="ts">
  import { LogOut, Monitor, Moon, Sun, Tv, Film, Activity, Settings } from "@lucide/svelte";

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

  import type { SubtitleManagerScreenModel } from "../hooks/use-subtitle-manager-screen-model.svelte.ts";
  import DashboardPanel from "../dashboard/dashboard-panel.svelte";
  import SettingsPanel from "../settings/settings-panel.svelte";
  import MovieListPanel from "../movie/movie-list-panel.svelte";
  import MovieSubtitleDrawer from "../movie/movie-subtitle-drawer.svelte";
  import UploadBlockingOverlay from "../shared/upload-blocking-overlay.svelte";
  import TvSubtitleDrawer from "../tv/tv-subtitle-drawer.svelte";
  import TvSeriesListPanel from "../tv/tv-series-list-panel.svelte";

  const THEME_CYCLE: ThemePreference[] = ["system", "light", "dark"];

  const themeStore = useTheme();
  const i18n = useI18n();

  const currentThemeLabel = $derived(
    themeStore.theme === "light"
      ? i18n.t("theme.light")
      : themeStore.theme === "dark"
        ? i18n.t("theme.dark")
        : i18n.t("theme.system")
  );
  const nextTheme = $derived(THEME_CYCLE[(THEME_CYCLE.indexOf(themeStore.theme) + 1) % THEME_CYCLE.length]);
  const themeTitle = $derived(`${i18n.t("sidebar.changeTheme")}: ${currentThemeLabel}`);

  let { model, showSignOut = false, onSignOut }: {
    model: SubtitleManagerScreenModel;
    showSignOut?: boolean;
    onSignOut?: () => void;
  } = $props();

  let signOutConfirmOpen = $state(false);
  let movieDrawer = $state<{ openUploadPicker?: () => void } | null>(null);

  $effect(() => {
    model.dialogs.movieDetailsRef.current = movieDrawer
      ? { openUploadPicker: () => movieDrawer?.openUploadPicker?.() }
      : null;
  });

  const activeTabLabel = $derived(
    model.shell.navItems.find((item) => item.key === model.shell.activeTab)?.label ?? model.shell.activeTab
  );
  const refreshDisabled = $derived(model.shell.operationLocked);
  const refreshLabel = $derived(
    model.shell.refreshPending
      ? i18n.t("sidebar.refreshingTab", { tab: activeTabLabel })
      : i18n.t("sidebar.refreshTab", { tab: activeTabLabel })
  );

  const notifyUploadInProgress = () => {
    emitToast({ level: "info", message: i18n.t("toast.uploadInProgressTitle") });
  };

  function openTvManagerForRow(series: TvSeriesSummary) {
    model.tv.openManagerForSeries(series.path);
  }

  function closeMovieDetail() {
    if (model.subtitleActions.uploading) {
      notifyUploadInProgress();
      return;
    }
    model.dialogs.setMovieManagerOpen(false);
  }

  function closeTvDetail() {
    if (model.subtitleActions.uploading) {
      notifyUploadInProgress();
      return;
    }
    model.dialogs.setTvDrawerOpen(false);
  }

  function handleTvDrawerModeChange(mode: typeof model.dialogs.tvDrawerMode) {
    model.dialogs.setTvDrawerMode(mode);
    if (mode === "batch") {
      void model.dialogs.loadTvBatchCandidates();
      return;
    }
    void model.dialogs.loadTvWorkspaceOnDemand();
  }

  const showMovieDetail = $derived(model.shell.activeTab === "movie" && model.dialogs.movieManagerOpen);
  const showTvDetail = $derived(model.shell.activeTab === "tv" && model.dialogs.tvDrawerOpen);
  const showPosterWall = $derived(
    (model.shell.activeTab === "movie" && !model.dialogs.movieManagerOpen) ||
      (model.shell.activeTab === "tv" && !model.dialogs.tvDrawerOpen)
  );
</script>

<div class="relative flex h-full min-h-0 w-full min-w-0 flex-col bg-background">
  <header class="relative z-30 shrink-0 bg-sidebar/85 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-xl sm:px-6 lg:py-0">
    <div class="flex min-h-12 flex-wrap items-center justify-between gap-2 lg:h-14 lg:flex-nowrap">
      <a
        href={APP_REPOSITORY_URL}
        target="_blank"
        rel="noreferrer"
        class="surface-transition focus-ring flex shrink-0 items-center gap-2.5 rounded-lg p-1 text-foreground hover:opacity-90"
        title={`Subtitle UI v${APP_VERSION}`}
        aria-label={i18n.t("sidebar.githubAria", { version: APP_VERSION })}
      >
        <img src="/icon.svg" alt="" aria-hidden="true" width={32} height={32} class="h-8 w-8 shrink-0" />
        <span class="hidden items-center gap-2 sm:inline-flex">
          <span class="text-sm font-semibold tracking-tight text-foreground">Subtitle UI</span>
          <span class="rounded-full border border-border bg-surface-subtle/80 px-1.5 py-0.5 font-mono text-[11px] leading-none text-muted-foreground tabular-nums">
            {`v${APP_VERSION}`}
          </span>
        </span>
      </a>

      <div
        role="tablist"
        aria-label={i18n.t("sidebar.nav")}
        class="order-3 flex w-full items-center justify-start gap-1 overflow-x-auto pb-0.5 sm:order-none sm:w-auto sm:justify-center sm:pb-0"
      >
        {#each model.shell.navItems as item (item.key)}
          {const active = $derived(model.shell.activeTab === item.key)}
          {const Icon = $derived(item.key === "tv" ? Tv : item.key === "movie" ? Film : item.key === "dashboard" ? Activity : Settings)}
          <button
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={item.label}
            class={cn(
              "ui-control focus-ring-inset surface-transition inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60",
              active
                ? "bg-selection text-selection-foreground shadow-sm"
                : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            )}
            disabled={model.subtitleActions.uploading || model.dashboard.pending.tabSwitch}
            onclick={() => void model.shell.switchTab(item.key)}
          >
            <span class="flex h-4 w-4 shrink-0 items-center justify-center">
              <Icon class="h-4 w-4" />
            </span>
            <span>{item.label}</span>
          </button>
        {/each}
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
          onclick={() => themeStore.setTheme(nextTheme)}
          aria-label={themeTitle}
          title={themeTitle}
        >
          {#if themeStore.theme === "light"}
            <Sun class="h-4 w-4" />
          {:else if themeStore.theme === "dark"}
            <Moon class="h-4 w-4" />
          {:else}
            <Monitor class="h-4 w-4" />
          {/if}
          <span class="hidden xl:inline">{currentThemeLabel}</span>
        </Button>

        {#if showSignOut && onSignOut}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="h-8 w-8 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            aria-label={i18n.t("auth.signOut")}
            title={i18n.t("auth.signOut")}
            onclick={() => (signOutConfirmOpen = true)}
          >
            <LogOut class="h-4 w-4" />
          </Button>
        {/if}
      </div>
    </div>
  </header>

  {#if showSignOut && onSignOut}
    <AlertDialog bind:open={signOutConfirmOpen}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <div class="flex items-center gap-3">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
              <LogOut class="h-4 w-4" aria-hidden="true" />
            </span>
            <AlertDialogTitle>{i18n.t("auth.signOutConfirmTitle")}</AlertDialogTitle>
          </div>
        </AlertDialogHeader>
        <AlertDialogBody>
          <AlertDialogDescription>{i18n.t("auth.signOutConfirmDescription")}</AlertDialogDescription>
        </AlertDialogBody>
        <AlertDialogFooter>
          <AlertDialogCancel>{i18n.t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onclick={() => {
              signOutConfirmOpen = false;
              onSignOut?.();
            }}
          >
            {i18n.t("auth.signOut")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  {/if}

  <div class="min-h-0 min-w-0 flex-1 lg:flex lg:h-full lg:flex-col">
    <div class={cn("flex min-h-0 flex-1 flex-col bg-background", showPosterWall && "h-full")}>
      {#if model.shell.activeTab === "dashboard"}
        <div class="min-h-0 flex-1 lg:h-full">
          <DashboardPanel
            scanStatus={model.dashboard.scanStatus}
            directoryScan={model.dashboard.directoryScan}
            pending={model.dashboard.pending}
            operationLocked={model.shell.operationLocked}
            scanPending={model.dashboard.pending.scan}
            triggerScan={model.shell.triggerScan}
            logs={model.dashboard.logs}
            logsPager={model.dashboard.logsPager}
            logsAction={model.dashboard.logsAction}
            logActions={model.dashboard.logActions}
            onSetLogsPage={model.dashboard.setLogsPage}
            onSetLogsAction={model.dashboard.setLogsAction}
            onRefreshLogs={model.dashboard.refreshLogs}
            onClearLogs={model.dashboard.clearLogs}
            onLogsDialogOpenChange={model.dashboard.setLogsDialogOpen}
            formatTime={model.dashboard.formatTime}
          />
        </div>
      {/if}

      {#if model.shell.activeTab === "settings"}
        <div class="min-h-0 flex-1 lg:h-full">
          <SettingsPanel versionInfo={model.dashboard.versionInfo} />
        </div>
      {/if}

      {#if model.shell.activeTab === "movie"}
        <div class={cn("min-h-[var(--panel-min-h)] flex-1 lg:h-full", showMovieDetail && "hidden")}>
          <MovieListPanel
            query={model.movie.query}
            onQueryChange={model.movie.setQuery}
            videos={model.movie.videos}
            pager={model.movie.pager}
            sortBy={model.movie.sortBy}
            sortOrder={model.movie.sortOrder}
            onSortByChange={model.movie.setSortBy}
            onToggleSortOrder={model.movie.toggleSortOrder}
            onSetPage={model.movie.setPage}
            onPageSizeChange={model.movie.setPageSize}
            onOpenManager={model.movie.openManager}
            operationLocked={model.shell.operationLocked}
            onRefresh={model.shell.refreshActiveTab}
            refreshing={model.shell.refreshPending}
            refreshDisabled={refreshDisabled}
            refreshLabel={refreshLabel}
            pending={model.movie.pending}
            visible={!showMovieDetail}
          />
        </div>
        {#if showMovieDetail}
          <div class="flex min-h-0 flex-1 flex-col animate-fade-in-fast lg:h-full">
            <MovieSubtitleDrawer
              bind:this={movieDrawer}
              selectedVideo={model.movie.selectedVideo}
              emptyText={i18n.t("details.movieEmpty")}
              onBack={closeMovieDetail}
              onUpload={model.subtitleActions.uploadSubtitle}
              onReplace={model.subtitleActions.replaceSubtitle}
              onConvertSubtitle={model.subtitleActions.convertSubtitleToAss}
              onOffsetSubtitle={model.subtitleActions.offsetSubtitleTiming}
              onRemove={model.subtitleActions.removeSubtitle}
              onPreviewSubtitle={model.subtitleActions.previewSubtitle}
              onSearchSubHD={model.subtitleActions.searchSubHDSubtitles}
              onDownloadSubHD={model.subtitleActions.downloadSubHDSubtitle}
              onRefreshVideo={model.subtitleActions.refreshVideoAfterMutation}
              formatTime={model.subtitleActions.formatTime}
              busy={model.subtitleActions.operationLocked}
              uploading={model.subtitleActions.uploading}
              uploadingMessage={model.subtitleActions.uploadingMessage}
              subtitleAction={model.subtitleActions.subtitleAction}
            />
          </div>
        {/if}
      {/if}

      {#if model.shell.activeTab === "tv"}
        <div class={cn("min-h-[var(--panel-min-h)] flex-1 lg:h-full", showTvDetail && "hidden")}>
          <TvSeriesListPanel
            query={model.tv.query}
            onQueryChange={model.tv.setQuery}
            rows={model.tv.rows}
            pager={model.tv.pager}
            sortBy={model.tv.sortBy}
            sortOrder={model.tv.sortOrder}
            onSortByChange={model.tv.setSortBy}
            onToggleSortOrder={model.tv.toggleSortOrder}
            onSetPage={model.tv.setPage}
            onPageSizeChange={model.tv.setPageSize}
            onOpenManager={openTvManagerForRow}
            operationLocked={model.shell.operationLocked}
            onRefresh={model.shell.refreshActiveTab}
            refreshing={model.shell.refreshPending}
            refreshDisabled={refreshDisabled}
            refreshLabel={refreshLabel}
            showScanPrompt={model.tv.showScanPrompt}
            onTriggerScan={model.shell.triggerScan}
            loading={model.tv.scanLoading}
            pending={model.tv.pendingList}
            visible={!showTvDetail}
          />
        </div>
        {#if showTvDetail}
          <div class="flex min-h-0 flex-1 flex-col animate-fade-in-fast lg:h-full">
            <TvSubtitleDrawer
              selectedSeries={model.tv.selectedSeries}
              selectedSeason={model.tv.selectedSeason}
              seasonOptions={model.tv.seasonOptions}
              videos={model.tv.videos}
              seriesVideos={model.tv.seriesVideos}
              selectedVideo={model.tv.selectedVideo}
              selectedVideoId={model.tv.selectedVideoId}
              onSelectVideo={model.tv.selectVideo}
              onSeasonChange={model.tv.setSelectedSeason}
              onBack={closeTvDetail}
              onUpload={model.subtitleActions.uploadSubtitle}
              onReplace={model.subtitleActions.replaceSubtitle}
              onConvertSubtitle={model.subtitleActions.convertSubtitleToAss}
              onOffsetSubtitle={model.subtitleActions.offsetSubtitleTiming}
              onRemove={model.subtitleActions.removeSubtitle}
              onPreviewSubtitle={model.subtitleActions.previewSubtitle}
              onSearchSubHD={model.subtitleActions.searchSubHDSubtitles}
              onDownloadSubHD={model.subtitleActions.downloadSubHDSubtitle}
              formatTime={model.subtitleActions.formatTime}
              busy={model.subtitleActions.operationLocked}
              uploading={model.subtitleActions.uploading}
              uploadingMessage={model.subtitleActions.uploadingMessage}
              episodesPending={model.tv.episodesPending}
              subtitleAction={model.subtitleActions.subtitleAction}
              drawerMode={model.dialogs.tvDrawerMode}
              onModeChange={handleTvDrawerModeChange}
              onLoadBatchCandidates={model.dialogs.loadTvBatchCandidates}
              onUploadBatch={model.dialogs.uploadBatchSubtitles}
              onDeleteBatch={model.dialogs.removeSubtitlesBatch}
              onSearchSubHDSeasonPacks={model.dialogs.searchSubHDSeasonPacks}
              onPrepareSubHDSeason={model.dialogs.prepareSubHDSeasonPack}
              onInstallSubHDSeason={model.dialogs.installSubHDSeasonPack}
              onRefreshVideo={model.subtitleActions.refreshVideoAfterMutation}
              onRefreshSeriesVideos={model.subtitleActions.refreshSeriesVideos}
            />
          </div>
        {/if}
      {/if}
    </div>
  </div>

  {#if model.subtitleActions.uploading}
    <UploadBlockingOverlay message={model.subtitleActions.uploadingMessage} />
  {/if}
</div>
