<script lang="ts">
  import { untrack } from "svelte";
  import { ArrowLeft, CaseSensitive, Play, Search, CloudUpload } from "@lucide/svelte";

  import { useJellyfinEnabled } from "@/hooks/use-jellyfin-enabled.svelte.ts";
  import { useI18n } from "@/lib/i18n";
  import { sameDisplayText } from "@/lib/subtitle-manager/media-metadata";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";
  import { ScrollArea } from "@/components/ui/scroll-area";

  import type { SubtitleDetailsPanelProps } from "../types";
  import EmptyPanel from "../shared/empty-panel.svelte";
  import MediaExternalLinks from "../shared/media-external-links.svelte";
  import { InlinePending, SpinnerIcon } from "../shared/pending-state";
  import PlaybackStatusMark from "../shared/playback-status-mark.svelte";
  import PosterThumbnail from "../shared/poster-thumbnail.svelte";
  import DeleteSubtitleDialog from "../subtitle/dialogs/delete-subtitle-dialog.svelte";
  import NormalizeSubtitlesDialog from "../subtitle/dialogs/normalize-subtitles-dialog.svelte";
  import type { NormalizeDialogScope } from "../subtitle/dialogs/normalize-subtitles-types";
  import EmbeddedSubtitlesSummary from "../subtitle/embedded-subtitles-summary.svelte";
  import SubtitleDetailsDialogs from "../subtitle/subtitle-details-dialogs.svelte";
  import SubtitleTrackCard from "../subtitle/subtitle-track-card.svelte";
  import {
    ACCEPTED_SUBTITLE_UPLOAD_TYPES,
    useSubtitleFileWorkflow
  } from "../subtitle/use-subtitle-file-workflow.svelte.ts";

  type MovieSubtitleDrawerProps = Pick<
    SubtitleDetailsPanelProps,
    | "selectedVideo"
    | "emptyText"
    | "onUpload"
    | "onReplace"
    | "onConvertSubtitle"
    | "onOffsetSubtitle"
    | "onRemove"
    | "onPreviewSubtitle"
    | "onSearchSubHD"
    | "onDownloadSubHD"
    | "formatTime"
    | "busy"
    | "uploading"
    | "uploadingMessage"
    | "subtitleAction"
  > & {
    onBack?: () => void;
    onRefreshVideo?: (video: NonNullable<SubtitleDetailsPanelProps["selectedVideo"]>) => Promise<void>;
  };

  let {
    selectedVideo,
    emptyText,
    onBack,
    onUpload,
    onReplace,
    onConvertSubtitle,
    onOffsetSubtitle,
    onRemove,
    onPreviewSubtitle,
    onSearchSubHD,
    onDownloadSubHD,
    onRefreshVideo,
    formatTime,
    busy,
    uploading,
    uploadingMessage,
    subtitleAction
  }: MovieSubtitleDrawerProps = $props();

  const i18n = useI18n();
  const movieActionClass = "min-w-0 gap-1.5 px-2 text-xs max-sm:h-auto max-sm:min-h-9 max-sm:whitespace-normal sm:max-md:[&>svg[aria-hidden]]:hidden sm:px-2.5 xl:gap-2 xl:px-4 xl:text-sm";
  const jellyfin = useJellyfinEnabled();
  let downloadDialogOpen = $state(false);
  let normalizeOpen = $state(false);
  let normalizeScope = $state<NormalizeDialogScope | null>(null);
  let playPreviewOpen = $state(false);
  let uploadInputEl = $state<HTMLInputElement | null>(null);

  const canAutoDownload = $derived(Boolean(onSearchSubHD && onDownloadSubHD));
  const canPlayPreview = $derived(jellyfin.loaded && jellyfin.enabled && Boolean(selectedVideo));
  const canShowEmbedded = $derived(jellyfin.loaded && jellyfin.enabled && Boolean(selectedVideo));

  let previousVideoId = untrack(() => selectedVideo?.id ?? "");
  $effect(() => {
    const nextVideoId = selectedVideo?.id ?? "";
    if (previousVideoId !== nextVideoId) {
      previousVideoId = nextVideoId;
      playPreviewOpen = false;
      downloadDialogOpen = false;
      normalizeOpen = false;
      normalizeScope = null;
    }
  });

  $effect(() => {
    if (!canPlayPreview && playPreviewOpen) {
      playPreviewOpen = false;
    }
  });

  const workflow = useSubtitleFileWorkflow({
    get selectedVideo() {
      return selectedVideo;
    },
    get busy() {
      return busy;
    },
    get onUpload() {
      return onUpload;
    },
    get onReplace() {
      return onReplace;
    },
    get onConvertSubtitle() {
      return onConvertSubtitle;
    },
    get onOffsetSubtitle() {
      return onOffsetSubtitle;
    },
    get onRemove() {
      return onRemove;
    },
    get onPreviewSubtitle() {
      return onPreviewSubtitle;
    },
    confirmReplace: true
  });

  $effect(() => {
    workflow.setUploadInputNode(uploadInputEl);
    return () => workflow.setUploadInputNode(null);
  });

  export function openUploadPicker() {
    workflow.openUploadPicker();
  }

  const uploadPending = $derived(subtitleAction?.kind === "upload" && subtitleAction.videoId === selectedVideo?.id);
  const downloadPending = $derived(subtitleAction?.kind === "download" && subtitleAction.videoId === selectedVideo?.id);
  const selectedMovieTitle = $derived(
    selectedVideo?.title || selectedVideo?.fileName || i18n.t("details.movieManagementTitle")
  );
  const uploadDisabled = $derived(busy || workflow.zipLoading || !selectedVideo);

  $effect(() => {
    const back = onBack;
    if (!back) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        uploading ||
        downloadDialogOpen ||
        normalizeOpen ||
        playPreviewOpen
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]')) {
        return;
      }
      event.preventDefault();
      back?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });
</script>

<div class="flex h-full min-h-0 w-full flex-col bg-background">
  <input
    bind:this={uploadInputEl}
    type="file"
    accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
    class="hidden"
    onchange={workflow.onUploadFileChange}
  />

  {#if !selectedVideo}
    <div class="flex min-h-0 flex-1 items-center justify-center p-6">
      <EmptyPanel padded={false}>{emptyText}</EmptyPanel>
    </div>
  {:else}
    <ScrollArea class="min-h-0 flex-1">
      <div class="pb-[max(2rem,env(safe-area-inset-bottom))]">
        <!-- On tablets the back button, poster, identity and links share the first grid row. -->
        <section class="spore-grained border-b border-border bg-card">
          <div class="mx-auto w-full max-w-6xl px-3 pt-[max(0.25rem,env(safe-area-inset-top))] pb-3 sm:px-4 sm:pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-3 sm:max-xl:grid sm:max-xl:items-start sm:max-xl:gap-x-3 sm:max-xl:grid-cols-[auto_5rem_minmax(0,1fr)_auto] sm:max-xl:gap-y-2 xl:px-6 xl:pt-4 xl:pb-6">
            <div class="mb-1 flex flex-wrap items-center justify-between gap-1.5 sm:max-xl:contents xl:mb-4">
              {#if onBack}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  class="-ml-2 h-8 gap-1.5 px-3 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground sm:max-xl:size-9 sm:max-xl:px-0"
                  title={i18n.t("movie.backToLibrary")}
                  onclick={() => onBack?.()}
                  disabled={uploading}
                >
                  <ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" />
                  <span class="sm:max-xl:sr-only">{i18n.t("movie.backToLibrary")}</span>
                </Button>
              {:else}
                <div></div>
              {/if}
              <div class="sm:max-xl:col-start-4 sm:max-xl:row-start-1">
                <MediaExternalLinks imdbId={selectedVideo.imdbId} tmdbId={selectedVideo.tmdbId} mediaType="movie" />
              </div>
            </div>

            <div class="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:max-xl:contents xl:grid-cols-[8rem_minmax(0,1fr)] xl:gap-x-6 xl:gap-y-3">
              <div class="cinema-poster-frame overflow-hidden rounded-card bg-surface-subtle sm:row-span-2 sm:max-xl:col-start-2 sm:max-xl:row-start-1">
                <PosterThumbnail
                  src={selectedVideo.posterUrl}
                  class="aspect-[2/3] w-full rounded-none border-0"
                  imageClass="h-full w-full"
                  sizes="(max-width: 639px) 64px, (max-width: 1279px) 80px, 128px"
                />
              </div>

              <div class="min-w-0 space-y-1 sm:max-xl:col-start-3 sm:max-xl:row-start-1 xl:self-end xl:space-y-2">
                <div class="space-y-1 xl:space-y-1.5">
                  <h1 class="line-clamp-2 min-w-0 wrap-anywhere font-display text-xl font-semibold text-foreground sm:text-2xl xl:text-3xl" title={selectedMovieTitle}>
                    {selectedMovieTitle}
                  </h1>
                  {#if selectedVideo.originalTitle && !sameDisplayText(selectedVideo.originalTitle, selectedMovieTitle)}
                    <p class="truncate text-sm text-muted-foreground" title={selectedVideo.originalTitle}>{selectedVideo.originalTitle}</p>
                  {/if}
                  <div class="flex flex-wrap items-center gap-1.5">
                    {#if selectedVideo.year}
                      <Badge variant="secondary" class="font-mono tabular-nums">
                        {selectedVideo.year}
                      </Badge>
                    {/if}
                    <PlaybackStatusMark playback={selectedVideo.playback} variant="pill" />
                    {#if selectedVideo.subtitles.length === 0}
                      <Badge variant="warning">{i18n.t("movie.missingSubtitle")}</Badge>
                    {:else}
                      <Badge variant="secondary">
                        {i18n.t("tv.subtitleCount", { count: selectedVideo.subtitles.length })}
                      </Badge>
                    {/if}
                    {#if canShowEmbedded}
                      <EmbeddedSubtitlesSummary videoId={selectedVideo.id} jellyfinEnabled={true} />
                    {/if}
                  </div>
                </div>

                {#if selectedVideo.path && !sameDisplayText(selectedVideo.path, selectedMovieTitle)}
                  <p class="truncate font-mono text-xs text-foreground-subtle" title={selectedVideo.path}>
                    {selectedVideo.path}
                  </p>
                {/if}
              </div>

              <!-- Primary & Secondary Action Bar -->
              <div class="col-span-2 grid grid-cols-2 items-center gap-1.5 max-sm:[&>button:last-of-type:nth-child(odd)]:col-span-2 sm:flex sm:flex-wrap sm:self-start sm:max-xl:col-start-3 xl:col-span-1 xl:gap-2.5">
                {#if canAutoDownload}
                  <Button
                    type="button"
                    size="sm"
                    class={movieActionClass}
                    disabled={busy}
                    onclick={() => (downloadDialogOpen = true)}
                  >
                    {#if downloadPending}
                      <SpinnerIcon class="h-4 w-4" />
                    {:else}
                      <Search class="h-4 w-4" aria-hidden="true" />
                    {/if}
                    <span>{downloadPending ? i18n.t("download.downloading") : i18n.t("details.searchSubhd")}</span>
                  </Button>
                {/if}

                <Button
                  type="button"
                  size="sm"
                  variant={canAutoDownload ? "outline" : "default"}
                  class={movieActionClass}
                  disabled={uploadDisabled}
                  onclick={workflow.openUploadPicker}
                >
                  {#if uploadPending || workflow.zipLoading}
                    <SpinnerIcon class="h-4 w-4" />
                  {:else}
                    <CloudUpload class="h-4 w-4" aria-hidden="true" />
                  {/if}
                  <span>{uploadPending ? uploadingMessage || i18n.t("details.uploading") : i18n.t("details.uploadSubtitle")}</span>
                </Button>

                {#if canPlayPreview}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    class={movieActionClass}
                    disabled={busy || !selectedVideo}
                    onclick={() => (playPreviewOpen = true)}
                  >
                    <Play class="h-4 w-4" aria-hidden="true" />
                    <span>{i18n.t("common.playPreview")}</span>
                  </Button>
                {/if}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  class={movieActionClass}
                  disabled={busy || !selectedVideo || selectedVideo.subtitles.length === 0}
                  onclick={() => {
                    if (!selectedVideo) return;
                    normalizeScope = { kind: "video", videoId: selectedVideo.id };
                    normalizeOpen = true;
                  }}
                >
                  <CaseSensitive class="h-4 w-4" aria-hidden="true" />
                  <span>{i18n.t("normalize.action")}</span>
                </Button>

                {#if workflow.zipLoading}
                  <InlinePending label={i18n.t("details.parsingArchive")} />
                {/if}
              </div>

              {#if workflow.zipPickError}
                <p class="col-span-full wrap-anywhere text-sm text-destructive-muted">{workflow.zipPickError}</p>
              {/if}
            </div>
          </div>
        </section>

        <!-- Subtitle Tracks Body -->
        <div class="mx-auto w-full max-w-6xl space-y-2.5 px-3 py-3 sm:px-4 xl:space-y-4 xl:px-6 xl:py-6">
          <div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-b border-border/80 pb-2 xl:pb-3">
            <h2 class="min-w-0 break-words text-base font-medium text-foreground">
              {i18n.t("details.externalSubtitles")}
              <span class="ml-2 font-mono text-xs font-normal text-muted-foreground tabular-nums">
                {selectedVideo.subtitles.length}
              </span>
            </h2>
            <span class="font-mono text-xs text-muted-foreground tabular-nums">
              {i18n.t("info.updated")}: {formatTime(selectedVideo.updatedAt)}
            </span>
          </div>

          {#if selectedVideo.subtitles.length === 0}
            <EmptyPanel class="min-h-0 px-6 py-10" padded={false}>
              {i18n.t("common.noSubtitles")}
            </EmptyPanel>
          {:else}
            <div class="@container/tracks space-y-2 xl:space-y-3">
              {#each selectedVideo.subtitles as subtitle (subtitle.id)}
                {const deletePending = $derived(
                  subtitleAction?.kind === "delete" && subtitleAction.subtitleId === subtitle.id
                )}
                <SubtitleTrackCard
                  {subtitle}
                  {busy}
                  {subtitleAction}
                  {formatTime}
                  replaceInputRef={(node) => workflow.setReplaceInputNode(subtitle.id, node)}
                  onReplaceFileChange={(event) => {
                    void workflow.onReplaceFilePicked(subtitle, event);
                  }}
                  onPreview={() => void workflow.openStoredSubtitlePreview(subtitle)}
                  onReplaceClick={() => workflow.replaceInputRef.current[subtitle.id]?.click()}
                  onConvert={() => {
                    workflow.setPendingConvertSubtitle(subtitle);
                    workflow.setConvertSourceEncoding("auto");
                  }}
                  onOffset={() => {
                    workflow.setPendingOffsetSubtitle(subtitle);
                    workflow.setOffsetSeconds("");
                  }}
                  onDelete={() => workflow.setDeleteDialogSubtitleId(subtitle.id)}
                >
                  {#snippet deleteDialog()}
                    <DeleteSubtitleDialog
                      open={workflow.deleteDialogSubtitleId === subtitle.id}
                      onOpenChange={(open) => {
                        if (!open) {
                          if (deletePending) {
                            return;
                          }
                          workflow.setDeleteDialogSubtitleId((current) =>
                            current === subtitle.id ? null : current
                          );
                          return;
                        }
                        workflow.setDeleteDialogSubtitleId(subtitle.id);
                      }}
                      {subtitle}
                      {deletePending}
                      onConfirm={() => {
                        void workflow.confirmDeleteSubtitle(subtitle);
                      }}
                    />
                  {/snippet}
                </SubtitleTrackCard>
              {/each}
            </div>
          {/if}
        </div>
      </div>
    </ScrollArea>
  {/if}

  <SubtitleDetailsDialogs
    {workflow}
    {selectedVideo}
    {busy}
    {uploading}
    {subtitleAction}
    {uploadPending}
    {downloadPending}
    {canPlayPreview}
    {canAutoDownload}
    {playPreviewOpen}
    setPlayPreviewOpen={(open) => (playPreviewOpen = open)}
    {downloadDialogOpen}
    setDownloadDialogOpen={(open) => (downloadDialogOpen = open)}
    showUploadButton={true}
    {onPreviewSubtitle}
    {onSearchSubHD}
    {onDownloadSubHD}
  />

  <NormalizeSubtitlesDialog
    open={normalizeOpen}
    onOpenChange={(open) => {
      normalizeOpen = open;
      if (!open) normalizeScope = null;
    }}
    scope={normalizeScope}
    onApplied={async () => {
      if (selectedVideo && onRefreshVideo) {
        await onRefreshVideo(selectedVideo);
      }
    }}
  />
</div>

<style>
  h1,
  h2 {
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }
</style>
