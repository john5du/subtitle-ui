<script lang="ts">
  import { ArrowLeft, CaseSensitive, Layers, ListVideo, ListX } from "@lucide/svelte";

  import PanelPending from "../shared/panel-pending.svelte";
  import { useI18n } from "@/lib/i18n";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
  import EmptyPanel from "../shared/empty-panel.svelte";
  import MediaExternalLinks from "../shared/media-external-links.svelte";
  import RowActionsMenu from "../shared/row-actions-menu.svelte";
  import PosterThumbnail from "../shared/poster-thumbnail.svelte";

  import type {
    BatchSubtitleDeleteItem,
    BatchSubtitleUploadItem,
    BatchSubtitleUploadResult,
    PendingSubtitleAction,
    SubHDSeasonInstallOptions,
    SubHDSeasonPacksResult,
    SubHDSeasonPrepareOptions,
    SubHDSeasonPrepareResult,
    TvSeasonOption,
    TvSeriesSummary,
    Video
  } from "@/lib/types";
  import type { SubtitleDetailsPanelProps, TvDrawerMode } from "../types";
  import { tvSeriesDisplayTitleParts } from "@/lib/subtitle-manager/media-metadata";
  import NormalizeSubtitlesDialog from "../subtitle/dialogs/normalize-subtitles-dialog.svelte";
  import TvBatchDeleteDialog from "./tv-batch-delete-dialog.svelte";
  import TvSubtitleManagementPanel from "./tv-subtitle-management-panel.svelte";

  type NormalizeDialogScope =
    | { kind: "video"; videoId: string }
    | { kind: "season"; path?: string; key?: string; season: number };

  interface TvSubtitleDrawerProps {
    selectedSeries: TvSeriesSummary | null;
    selectedSeason: string;
    seasonOptions: TvSeasonOption[];
    videos: Video[];
    seriesVideos: Video[];
    selectedVideo: Video | null;
    selectedVideoId: string;
    onSelectVideo: (video: Video) => void;
    onSeasonChange: (value: string) => void;
    onBack?: () => void;
    onUpload: SubtitleDetailsPanelProps["onUpload"];
    onReplace: SubtitleDetailsPanelProps["onReplace"];
    onConvertSubtitle: SubtitleDetailsPanelProps["onConvertSubtitle"];
    onOffsetSubtitle: SubtitleDetailsPanelProps["onOffsetSubtitle"];
    onRemove: SubtitleDetailsPanelProps["onRemove"];
    onPreviewSubtitle: SubtitleDetailsPanelProps["onPreviewSubtitle"];
    onSearchSubHD?: SubtitleDetailsPanelProps["onSearchSubHD"];
    onDownloadSubHD?: SubtitleDetailsPanelProps["onDownloadSubHD"];
    formatTime: SubtitleDetailsPanelProps["formatTime"];
    busy: boolean;
    uploading: boolean;
    uploadingMessage: string;
    episodesPending: boolean;
    subtitleAction: PendingSubtitleAction | null;
    drawerMode: TvDrawerMode;
    onModeChange: (mode: TvDrawerMode) => void;
    onLoadBatchCandidates: () => Promise<Video[]>;
    onUploadBatch: (items: BatchSubtitleUploadItem[]) => Promise<BatchSubtitleUploadResult>;
    onDeleteBatch: (items: BatchSubtitleDeleteItem[]) => Promise<BatchSubtitleUploadResult>;
    onSearchSubHDSeasonPacks?: (
      video: Video,
      opts?: { query?: string; season?: number; providerId?: string; signal?: AbortSignal }
    ) => Promise<SubHDSeasonPacksResult>;
    onPrepareSubHDSeason?: (options: SubHDSeasonPrepareOptions) => Promise<SubHDSeasonPrepareResult>;
    onInstallSubHDSeason?: (options: SubHDSeasonInstallOptions) => Promise<BatchSubtitleUploadResult>;
    onRefreshVideo?: (video: Video) => Promise<void>;
    onRefreshSeriesVideos?: (seriesPath: string) => Promise<void>;
  }

  let {
    selectedSeries,
    selectedSeason,
    seasonOptions,
    videos,
    seriesVideos,
    selectedVideo,
    selectedVideoId,
    onSelectVideo,
    onSeasonChange,
    onBack,
    onUpload,
    onReplace,
    onConvertSubtitle,
    onOffsetSubtitle,
    onRemove,
    onPreviewSubtitle,
    onSearchSubHD,
    onDownloadSubHD,
    formatTime,
    busy,
    uploading,
    uploadingMessage,
    episodesPending,
    subtitleAction,
    drawerMode,
    onModeChange,
    onLoadBatchCandidates,
    onUploadBatch,
    onDeleteBatch,
    onSearchSubHDSeasonPacks,
    onPrepareSubHDSeason,
    onInstallSubHDSeason,
    onRefreshVideo,
    onRefreshSeriesVideos
  }: TvSubtitleDrawerProps = $props();

  const i18n = useI18n();
  let batchDeleteOpen = $state(false);
  let normalizeOpen = $state(false);
  let normalizeScope = $state<NormalizeDialogScope | null>(null);

  const selectedSeriesTitle = $derived(tvSeriesDisplayTitleParts(selectedSeries, i18n.locale));
  const selectedSeriesPrimaryTitle = $derived(selectedSeriesTitle.title || selectedSeries?.path || "");
  const selectedSeriesFullTitle = $derived(selectedSeriesTitle.fullTitle || selectedSeriesPrimaryTitle);
  const selectedSeriesSubtitledCount = $derived(
    selectedSeries ? Math.max(selectedSeries.videoCount - selectedSeries.noSubtitleCount, 0) : 0
  );
  const selectedSeriesCoverageLabel = $derived(
    selectedSeries
      ? i18n.t("tv.subtitleCoverage", { subtitled: selectedSeriesSubtitledCount, total: selectedSeries.videoCount })
      : ""
  );
  const isComplete = $derived(
    Boolean(selectedSeries && selectedSeries.noSubtitleCount === 0 && selectedSeries.videoCount > 0)
  );
  const seasonActionsDisabled = $derived(busy || episodesPending || uploading);
  const currentSeason = $derived(seasonOptions.find((item) => item.value === selectedSeason)?.season);
  const normalizeDisabled = $derived(seasonActionsDisabled || videos.length === 0 || currentSeason == null);
  const useSeasonPills = $derived(seasonOptions.length > 0 && seasonOptions.length <= 6);
  const seasonSelectItems = $derived(seasonOptions.map((option) => ({ value: option.value, label: option.label })));

  function openNormalizeSeason() {
    if (!selectedSeries || currentSeason == null) return;
    normalizeScope = {
      kind: "season",
      path: selectedSeries.path,
      key: selectedSeries.key,
      season: currentSeason
    };
    normalizeOpen = true;
  }

  $effect(() => {
    if (!onBack) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || uploading || batchDeleteOpen || normalizeOpen) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]')) {
        return;
      }
      event.preventDefault();
      onBack?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });
</script>

<div class="flex h-full min-h-0 w-full flex-col overflow-y-auto bg-background">
  <!-- Unified Screening-room Header + Season Control Bar -->
  <section class="spore-grained shrink-0 border-b border-border bg-card">
    <div class="mx-auto w-full max-w-6xl px-3 pt-[max(0.25rem,env(safe-area-inset-top))] pb-2 sm:px-4 sm:pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-3 sm:max-xl:grid sm:max-xl:items-start sm:max-xl:gap-x-3 sm:max-xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:px-6 xl:pt-4 xl:pb-4">
      <!-- Tablet: the back button and links flank the identity instead of taking a separate row. -->
      <div class="mb-1 flex flex-wrap items-center justify-between gap-1.5 sm:max-xl:contents xl:mb-3">
        {#if onBack}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="-ml-2 h-8 gap-1.5 px-3 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground sm:max-xl:size-9 sm:max-xl:px-0"
            title={i18n.t("tv.backToLibrary")}
            onclick={() => onBack?.()}
            disabled={uploading}
          >
            <ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" />
            <span class="sm:max-xl:sr-only">{i18n.t("tv.backToLibrary")}</span>
          </Button>
        {:else}
          <div></div>
        {/if}

        {#if selectedSeries}
          <div class="ml-auto flex items-center gap-1.5 sm:max-xl:col-start-3 sm:max-xl:row-start-1">
            <MediaExternalLinks imdbId={selectedSeries.imdbId} tmdbId={selectedSeries.tmdbId} mediaType="tv" />
            <div class="md:hidden">
              <RowActionsMenu
                label={i18n.t("tv.seasonActions")}
                disabled={seasonActionsDisabled}
                items={[
                  { label: i18n.t("tv.normalizeAction"), disabled: normalizeDisabled, onSelect: openNormalizeSeason },
                  { label: i18n.t("tv.batchDeleteAction"), destructive: true, onSelect: () => (batchDeleteOpen = true) }
                ]}
              />
            </div>
          </div>
        {/if}
      </div>

      <!-- Series poster + identity -->
      {#if selectedSeries}
        <div class="flex items-center gap-3 sm:max-xl:col-start-2 sm:max-xl:row-start-1 xl:gap-4">
          <div class="cinema-poster-frame w-12 shrink-0 overflow-hidden rounded-lg bg-surface-subtle xl:w-16">
            <PosterThumbnail
              src={selectedSeries.posterUrl}
              class="aspect-[2/3] w-full rounded-none border-0"
              imageClass="h-full w-full"
              sizes="64px"
            />
          </div>

          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 xl:gap-x-2.5 xl:gap-y-1.5">
              <h1
                class="line-clamp-2 min-w-0 wrap-anywhere font-display text-xl font-semibold text-foreground sm:text-2xl xl:text-3xl"
                title={selectedSeriesFullTitle}
              >
                {selectedSeriesPrimaryTitle}
              </h1>
              {#if selectedSeries.latestEpisodeYear}
                <Badge variant="secondary" class="font-mono tabular-nums">
                  {selectedSeries.latestEpisodeYear}
                </Badge>
              {/if}
              <Badge
                variant={isComplete ? "success" : selectedSeries.noSubtitleCount > 0 ? "warning" : "secondary"}
                class="max-w-full"
                title={selectedSeriesCoverageLabel}
              >
                {selectedSeriesCoverageLabel}
              </Badge>
            </div>
            {#if selectedSeriesTitle.secondaryTitle}
              <p class="truncate text-sm text-muted-foreground" title={selectedSeriesTitle.secondaryTitle}>{selectedSeriesTitle.secondaryTitle}</p>
            {/if}
          </div>
        </div>
      {/if}

      <!-- Season selector, mode switch and season actions -->
      {#if selectedSeries}
        <div class="col-span-full mt-2 flex flex-wrap items-center justify-between gap-1.5 xl:mt-4 xl:gap-3">
          <!-- Use a single selector on phones and tablets instead of wrapping multiple rows of seasons. -->
          <div class="flex min-w-0 flex-wrap items-center gap-1.5">
            {#if useSeasonPills}
              {#each seasonOptions as option (option.value)}
                <button
                  type="button"
                  disabled={seasonActionsDisabled}
                  aria-pressed={option.value === selectedSeason}
                  onclick={() => onSeasonChange(option.value)}
                  class={cn(
                    "surface-transition focus-ring-inset h-8 whitespace-nowrap rounded-full px-2.5 text-xs xl:px-3.5 font-medium disabled:cursor-not-allowed disabled:opacity-55",
                    seasonOptions.length > 1 && "max-xl:hidden",
                    option.value === selectedSeason
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  )}
                >
                  {option.label}
                </button>
              {/each}
            {/if}
            {#if seasonOptions.length > 1}
              <Select
                value={selectedSeason}
                onValueChange={onSeasonChange}
                disabled={seasonActionsDisabled}
                items={seasonSelectItems}
              >
                <SelectTrigger
                  size="sm"
                  class={cn("h-8 w-24 gap-1 px-1.5 text-xs sm:w-28 xl:w-[148px]", useSeasonPills && "xl:hidden")}
                  aria-label={i18n.t("tv.selectSeason")}
                >
                  <SelectValue placeholder={i18n.t("tv.selectSeason")} />
                </SelectTrigger>
                <SelectContent>
                  {#each seasonOptions as option (option.value)}
                    <SelectItem value={option.value} label={option.label}>
                      {option.label}
                    </SelectItem>
                  {/each}
                </SelectContent>
              </Select>
            {/if}
          </div>

          <!-- Right: Mode segmented toggle + Season-level actions -->
          <div class="contents sm:flex sm:flex-wrap sm:items-center sm:gap-2">
            <div class="inline-flex items-center rounded-full border border-border bg-surface-subtle p-0.5">
              <button
                type="button"
                aria-pressed={drawerMode === "manage"}
                onclick={() => onModeChange("manage")}
                disabled={uploading || episodesPending}
                class={cn(
                  "surface-transition focus-ring-inset inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium xl:px-3 disabled:cursor-not-allowed disabled:opacity-55",
                  drawerMode === "manage"
                    ? "bg-card text-foreground ring-1 ring-inset ring-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ListVideo class="hidden h-3.5 w-3.5 min-[420px]:block" aria-hidden="true" />
                <span>{i18n.t("tv.workspaceSingle")}</span>
              </button>
              <button
                type="button"
                aria-pressed={drawerMode === "batch"}
                onclick={() => onModeChange("batch")}
                disabled={uploading || episodesPending}
                class={cn(
                  "surface-transition focus-ring-inset inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium xl:px-3 disabled:cursor-not-allowed disabled:opacity-55",
                  drawerMode === "batch"
                    ? "bg-card text-foreground ring-1 ring-inset ring-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Layers class="hidden h-3.5 w-3.5 min-[420px]:block" aria-hidden="true" />
                <span>{i18n.t("tv.workspaceBatch")}</span>
              </button>
            </div>

            <div class="hidden items-center gap-2 md:flex">
              <div class="h-4 w-px bg-border" aria-hidden="true"></div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                class="h-8 gap-1.5 px-2 text-xs xl:px-3"
                disabled={normalizeDisabled}
                onclick={openNormalizeSeason}
              >
                <CaseSensitive class="h-3.5 w-3.5" aria-hidden="true" />
                <span>{i18n.t("tv.normalizeAction")}</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="h-8 gap-1.5 px-2 text-xs xl:px-3 text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
                disabled={seasonActionsDisabled}
                onclick={() => (batchDeleteOpen = true)}
              >
                <ListX class="h-3.5 w-3.5" aria-hidden="true" />
                <span>{i18n.t("tv.batchDeleteAction")}</span>
              </Button>
            </div>
          </div>
        </div>
      {/if}
    </div>
  </section>

  <!-- Main Content Area -->
  {#if !selectedSeries}
    <div class="flex min-h-0 flex-1 items-center justify-center p-6">
      <EmptyPanel padded={false}>{i18n.t("tv.drawerEmptySeries")}</EmptyPanel>
    </div>
  {:else if drawerMode === "batch"}
    <div class="flex min-h-[max(22rem,65dvh)] flex-1 flex-col bg-background lg:min-h-[22rem] lg:overflow-hidden">
      {#key `${selectedSeries.path}:${selectedSeason}`}
        {#await import("./tv-season-batch-upload-dialog.svelte")}
          <PanelPending />
        {:then { TvSeasonBatchUploadWorkspace }}
          <TvSeasonBatchUploadWorkspace
            className="min-h-0 flex-1"
            {busy}
            {uploading}
            {uploadingMessage}
            onLoadBatchCandidates={currentSeason == null ? async () => videos : onLoadBatchCandidates}
            {onUploadBatch}
            {selectedSeries}
            {selectedSeason}
            seasonVideos={videos}
            {onSearchSubHDSeasonPacks}
            {onPrepareSubHDSeason}
            {onInstallSubHDSeason}
            onComplete={() => onModeChange("manage")}
            autoSearchOnMount={currentSeason != null}
          />
        {/await}
      {/key}
    </div>
  {:else}
    <div class="mx-auto flex min-h-[max(22rem,65dvh)] w-full max-w-6xl flex-1 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-3 lg:min-h-[22rem] lg:overflow-hidden xl:px-6 xl:py-4">
      <TvSubtitleManagementPanel
        className="min-h-0 h-full flex-1 overflow-hidden"
        variant="drawer"
        {selectedSeries}
        {selectedSeason}
        {seasonOptions}
        {videos}
        {selectedVideo}
        {selectedVideoId}
        {onSelectVideo}
        {onSeasonChange}
        {onUpload}
        {onReplace}
        {onConvertSubtitle}
        {onOffsetSubtitle}
        {onRemove}
        {onPreviewSubtitle}
        {onSearchSubHD}
        {onDownloadSubHD}
        {onRefreshVideo}
        {onRefreshSeriesVideos}
        {formatTime}
        {busy}
        {uploading}
        {uploadingMessage}
        {episodesPending}
        {subtitleAction}
      />
    </div>
  {/if}

  <NormalizeSubtitlesDialog
    open={normalizeOpen}
    onOpenChange={(next) => {
      normalizeOpen = next;
      if (!next) normalizeScope = null;
    }}
    scope={normalizeScope}
    onApplied={async () => {
      if (selectedSeries?.path && onRefreshSeriesVideos) {
        await onRefreshSeriesVideos(selectedSeries.path);
        return;
      }
      if (selectedVideo && onRefreshVideo) {
        await onRefreshVideo(selectedVideo);
      }
    }}
  />

  <TvBatchDeleteDialog
    open={batchDeleteOpen}
    onOpenChange={(next) => (batchDeleteOpen = next)}
    seriesTitle={selectedSeriesPrimaryTitle}
    {seriesVideos}
    {seasonOptions}
    initialSeason={selectedSeason}
    {busy}
    {uploading}
    {uploadingMessage}
    {onDeleteBatch}
  />
</div>

<style>
  h1 {
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }

  button {
    white-space: nowrap;
  }
</style>
