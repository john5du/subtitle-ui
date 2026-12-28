<script lang="ts">
  import { LogOut, Monitor, Moon, RefreshCw, Sun, Tv, Film, Activity, Settings } from "@lucide/svelte";

  import { APP_REPOSITORY_URL, APP_VERSION } from "@/lib/app-version";
  import PanelPending from "../shared/panel-pending.svelte";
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
  import MovieListPanel from "../movie/movie-list-panel.svelte";
  import ClearableSearchInput from "../shared/clearable-search-input.svelte";
  import {
    LibrarySortControl,
    MOVIE_SORT_OPTIONS,
    TV_SERIES_SORT_OPTIONS
  } from "../shared/library-sort-control";
  import { SpinnerIcon } from "../shared/pending-state";
  import UploadBlockingOverlay from "../shared/upload-blocking-overlay.svelte";
  import { createDebouncedDraftQuery } from "../shared/use-debounced-draft-query.svelte.ts";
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

  const tvDraftQuery = createDebouncedDraftQuery(
    () => model.tv.query,
    (value) => model.tv.setQuery(value)
  );
  const movieDraftQuery = createDebouncedDraftQuery(
    () => model.movie.query,
    (value) => model.movie.setQuery(value)
  );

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
  const showMovieWall = $derived(model.shell.activeTab === "movie" && !model.dialogs.movieManagerOpen);
  const showTvWall = $derived(model.shell.activeTab === "tv" && !model.dialogs.tvDrawerOpen);
  const showPosterWall = $derived(showMovieWall || showTvWall);
  const showMobileBottomNav = $derived(!showMovieDetail && !showTvDetail);
  const activeLibraryBusy = $derived(
    model.shell.refreshPending || (showTvWall && model.tv.pendingList) || (showMovieWall && model.movie.pending)
  );
  const navDisabled = $derived(model.subtitleActions.uploading || model.dashboard.pending.tabSwitch);
</script>

<div class="relative flex h-full min-h-0 w-full min-w-0 flex-col bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:pt-[env(safe-area-inset-top)]">
  <!-- Desktop single fused top bar (hidden on mobile; mobile uses bottom tab bar + compact 1-row toolbar) -->
  <header class="relative z-30 hidden shrink-0 border-b border-border bg-sidebar px-4 md:block lg:px-6">
    <div class="flex h-12 items-center justify-between gap-2 xl:h-14 xl:gap-3">
      <div class="flex min-w-0 shrink-0 items-center gap-3">
        <a
          href={APP_REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          class="surface-transition focus-ring flex shrink-0 items-center gap-2 rounded-full py-1 pr-1.5 pl-0.5 text-foreground hover:opacity-90"
          title={`Subtitle UI v${APP_VERSION}`}
          aria-label={i18n.t("sidebar.githubAria", { version: APP_VERSION })}
        >
          <img src="/icon.svg" alt="" aria-hidden="true" width={28} height={28} class="h-7 w-7 shrink-0 rounded-lg" />
          <span class="hidden items-baseline gap-1.5 lg:inline-flex">
            <span class="font-display text-sm font-semibold text-foreground">Subtitle UI</span>
            <span class="font-mono text-xs text-muted-foreground tabular-nums">
              {`v${APP_VERSION}`}
            </span>
          </span>
        </a>

        <div
          role="tablist"
          aria-label={i18n.t("sidebar.nav")}
          class="flex items-center gap-0.5 rounded-full border border-border bg-background/70 p-0.5"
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
                "ui-control focus-ring-inset surface-transition inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-55 xl:px-3",
                active
                  ? "bg-selection text-selection-foreground"
                  : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
              )}
              disabled={navDisabled}
              onclick={() => void model.shell.switchTab(item.key)}
            >
              <span class="hidden h-4 w-4 shrink-0 items-center justify-center min-[960px]:flex" aria-hidden="true">
                <Icon class="h-4 w-4" />
              </span>
              <span>{item.label}</span>
            </button>
          {/each}
        </div>
      </div>

      <div class="@container flex min-w-0 flex-1 items-center justify-end gap-2">
        {#if showTvWall}
          <ClearableSearchInput
            compact
            class="max-w-[180px] flex-1 xl:max-w-[240px]"
            value={tvDraftQuery.value}
            onChange={(value) => tvDraftQuery.setValue(value)}
            ariaLabel={i18n.t("tv.filterAria")}
            placeholder={i18n.t("tv.filterPlaceholder")}
          />
          <LibrarySortControl
            compact
            value={model.tv.sortBy}
            order={model.tv.sortOrder}
            options={TV_SERIES_SORT_OPTIONS}
            onValueChange={model.tv.setSortBy}
            onToggleOrder={model.tv.toggleSortOrder}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="h-8 w-8 shrink-0 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            onclick={() => void model.shell.refreshActiveTab()}
            disabled={refreshDisabled}
            aria-label={refreshLabel}
            title={refreshLabel}
          >
            {#if activeLibraryBusy}
              <SpinnerIcon class="h-4 w-4" />
            {:else}
              <RefreshCw class="h-4 w-4" aria-hidden="true" />
            {/if}
          </Button>
          <div class="h-4 w-px shrink-0 bg-border" aria-hidden="true"></div>
        {:else if showMovieWall}
          <ClearableSearchInput
            compact
            class="max-w-[180px] flex-1 xl:max-w-[240px]"
            value={movieDraftQuery.value}
            onChange={(value) => movieDraftQuery.setValue(value)}
            ariaLabel={i18n.t("movie.filterAria")}
            placeholder={i18n.t("movie.filterPlaceholder")}
          />
          <LibrarySortControl
            compact
            value={model.movie.sortBy}
            order={model.movie.sortOrder}
            options={MOVIE_SORT_OPTIONS}
            onValueChange={model.movie.setSortBy}
            onToggleOrder={model.movie.toggleSortOrder}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="h-8 w-8 shrink-0 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            onclick={() => void model.shell.refreshActiveTab()}
            disabled={refreshDisabled}
            aria-label={refreshLabel}
            title={refreshLabel}
          >
            {#if activeLibraryBusy}
              <SpinnerIcon class="h-4 w-4" />
            {:else}
              <RefreshCw class="h-4 w-4" aria-hidden="true" />
            {/if}
          </Button>
          <div class="h-4 w-px shrink-0 bg-border" aria-hidden="true"></div>
        {/if}

        <div class="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size={showPosterWall ? "icon-sm" : "sm"}
            class={cn(
              "h-8 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
              showPosterWall ? "w-8" : "gap-1.5 px-3"
            )}
            onclick={() => themeStore.setTheme(nextTheme)}
            aria-label={themeTitle}
            title={themeTitle}
          >
            {#if themeStore.theme === "light"}
              <Sun class="h-4 w-4" aria-hidden="true" />
            {:else if themeStore.theme === "dark"}
              <Moon class="h-4 w-4" aria-hidden="true" />
            {:else}
              <Monitor class="h-4 w-4" aria-hidden="true" />
            {/if}
            {#if !showPosterWall}
              <span class="hidden xl:inline">{currentThemeLabel}</span>
            {/if}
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
              <LogOut class="h-4 w-4" aria-hidden="true" />
            </Button>
          {/if}
        </div>
      </div>
    </div>
  </header>

  {#if showSignOut && onSignOut}
    <AlertDialog bind:open={signOutConfirmOpen}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <div class="flex items-center gap-2.5">
            <LogOut class="h-4 w-4 shrink-0 text-destructive-muted" aria-hidden="true" />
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

  <div class="flex min-h-0 min-w-0 flex-1 flex-col">
    <div class={cn("flex min-h-0 flex-1 flex-col bg-background", showPosterWall && "h-full")}>
      {#if model.shell.activeTab === "dashboard"}
        <div class="min-h-0 flex-1 lg:h-full">
          {#await import("../dashboard/dashboard-panel.svelte")}
            <PanelPending />
          {:then { default: DashboardPanel }}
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
          {/await}
        </div>
      {/if}

      {#if model.shell.activeTab === "settings"}
        <div class="min-h-0 flex-1 lg:h-full">
          {#await import("../settings/settings-panel.svelte")}
            <PanelPending />
          {:then { default: SettingsPanel }}
            <SettingsPanel
              versionInfo={model.dashboard.versionInfo}
              {showSignOut}
              onRequestSignOut={showSignOut && onSignOut ? () => (signOutConfirmOpen = true) : undefined}
            />
          {/await}
        </div>
      {/if}

      {#if model.shell.activeTab === "movie"}
        <div class={cn("min-h-0 flex-1 lg:h-full", showMovieDetail && "hidden")}>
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
            {#await import("../movie/movie-subtitle-drawer.svelte")}
              <PanelPending />
            {:then { default: MovieSubtitleDrawer }}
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
            {/await}
          </div>
        {/if}
      {/if}

      {#if model.shell.activeTab === "tv"}
        <div class={cn("min-h-0 flex-1 lg:h-full", showTvDetail && "hidden")}>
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
            {#await import("../tv/tv-subtitle-drawer.svelte")}
              <PanelPending />
            {:then { default: TvSubtitleDrawer }}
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
            {/await}
          </div>
        {/if}
      {/if}
    </div>
  </div>

  <!-- Mobile bottom tab bar (hidden on desktop and inside full-screen detail views) -->
  {#if showMobileBottomNav}
    <nav
      aria-label={i18n.t("sidebar.nav")}
      class="relative z-30 shrink-0 border-t border-border bg-sidebar px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div role="tablist" aria-label={i18n.t("sidebar.nav")} class="grid grid-cols-4 gap-1">
        {#each model.shell.navItems as item (item.key)}
          {const active = $derived(model.shell.activeTab === item.key)}
          {const Icon = $derived(item.key === "tv" ? Tv : item.key === "movie" ? Film : item.key === "dashboard" ? Activity : Settings)}
          <button
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={item.label}
            disabled={navDisabled}
            onclick={() => void model.shell.switchTab(item.key)}
            class={cn(
              "focus-ring-inset surface-transition flex min-h-11 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl px-1 py-1 text-[11px] font-medium leading-none min-[380px]:flex-row min-[380px]:gap-1.5 min-[380px]:text-xs disabled:cursor-not-allowed disabled:opacity-55",
              active
                ? "bg-selection text-selection-foreground"
                : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            )}
          >
            <Icon class="size-4 shrink-0" aria-hidden="true" />
            <span class="truncate">{item.label}</span>
          </button>
        {/each}
      </div>
    </nav>
  {/if}

  {#if model.subtitleActions.uploading}
    <UploadBlockingOverlay message={model.subtitleActions.uploadingMessage} />
  {/if}
</div>

<style>
  button {
    white-space: nowrap;
  }
</style>
