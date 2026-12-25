<script lang="ts">
  import { untrack } from "svelte";
  import { ArrowLeft, CaseSensitive, Play, Search, CloudUpload } from "@lucide/svelte";

  import { useJellyfinEnabled } from "@/hooks/use-jellyfin-enabled.svelte.ts";
  import { useI18n } from "@/lib/i18n";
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
        <!-- Cinema Backdrop Hero (seamless under global topbar) -->
        <section class="cinema-hero">
          {#if selectedVideo.posterUrl}
            <img
              src={selectedVideo.posterUrl}
              alt=""
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 -z-20 h-full w-full scale-110 object-cover opacity-20 blur-3xl dark:opacity-35"
            />
          {/if}
          <div
            class="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-background/55 via-background/80 to-background"
            aria-hidden="true"
          ></div>

          <div class="mx-auto w-full max-w-6xl px-4 pt-4 pb-6 sm:px-6 sm:pt-5 sm:pb-8">
            <div class="mb-5 flex flex-wrap items-center justify-between gap-2">
              {#if onBack}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  class="-ml-2 h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle/80 hover:text-foreground"
                  onclick={() => onBack?.()}
                  disabled={uploading}
                >
                  <ArrowLeft class="h-3.5 w-3.5" />
                  <span>{i18n.t("movie.backToLibrary")}</span>
                </Button>
              {:else}
                <div></div>
              {/if}
              <MediaExternalLinks imdbId={selectedVideo.imdbId} tmdbId={selectedVideo.tmdbId} mediaType="movie" />
            </div>

            <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-7">
              <div class="cinema-poster-frame w-28 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card sm:w-36">
                <PosterThumbnail
                  src={selectedVideo.posterUrl}
                  class="aspect-[2/3] w-full rounded-none border-0"
                  imageClass="h-full w-full"
                  sizes="144px"
                />
              </div>

              <div class="min-w-0 flex-1 space-y-3">
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center gap-2">
                    {#if selectedVideo.year}
                      <Badge variant="secondary" class="font-mono">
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

                  <h1 class="break-words text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    {selectedMovieTitle}
                  </h1>
                  {#if selectedVideo.originalTitle && selectedVideo.originalTitle !== selectedMovieTitle}
                    <p class="text-sm text-muted-foreground">{selectedVideo.originalTitle}</p>
                  {/if}
                </div>

                {#if selectedVideo.path}
                  <p class="truncate font-mono text-xs text-foreground-subtle" title={selectedVideo.path}>
                    {selectedVideo.path}
                  </p>
                {/if}

                <!-- Primary & Secondary Action Bar -->
                <div class="flex flex-wrap items-center gap-2.5 pt-1">
                  {#if canAutoDownload}
                    <Button
                      type="button"
                      size="sm"
                      class="h-9 gap-2 px-4 shadow-sm"
                      disabled={busy}
                      onclick={() => (downloadDialogOpen = true)}
                    >
                      {#if downloadPending}
                        <SpinnerIcon class="h-4 w-4" />
                      {:else}
                        <Search class="h-4 w-4" />
                      {/if}
                      <span>{downloadPending ? i18n.t("download.downloading") : i18n.t("details.searchSubhd")}</span>
                    </Button>
                  {/if}

                  <Button
                    type="button"
                    size="sm"
                    variant={canAutoDownload ? "outline" : "default"}
                    class="h-9 gap-2 px-3.5"
                    disabled={uploadDisabled}
                    onclick={workflow.openUploadPicker}
                  >
                    {#if uploadPending || workflow.zipLoading}
                      <SpinnerIcon class="h-4 w-4" />
                    {:else}
                      <CloudUpload class="h-4 w-4" />
                    {/if}
                    <span>{uploadPending ? uploadingMessage || i18n.t("details.uploading") : i18n.t("details.uploadSubtitle")}</span>
                  </Button>

                  {#if canPlayPreview}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      class="h-9 gap-2 px-3.5"
                      disabled={busy || !selectedVideo}
                      onclick={() => (playPreviewOpen = true)}
                    >
                      <Play class="h-4 w-4" />
                      <span>{i18n.t("common.playPreview")}</span>
                    </Button>
                  {/if}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    class="h-9 gap-2 px-3.5"
                    disabled={busy || !selectedVideo || selectedVideo.subtitles.length === 0}
                    onclick={() => {
                      if (!selectedVideo) return;
                      normalizeScope = { kind: "video", videoId: selectedVideo.id };
                      normalizeOpen = true;
                    }}
                  >
                    <CaseSensitive class="h-4 w-4" />
                    <span>{i18n.t("normalize.action")}</span>
                  </Button>

                  {#if workflow.zipLoading}
                    <InlinePending label={i18n.t("details.parsingArchive")} />
                  {/if}
                </div>

                {#if workflow.zipPickError}
                  <p class="text-sm text-destructive-muted">{workflow.zipPickError}</p>
                {/if}
              </div>
            </div>
          </div>
        </section>

        <!-- Subtitle Tracks Body -->
        <div class="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-foreground">
              {i18n.t("details.externalSubtitles")}
              <span class="ml-2 font-mono text-xs font-normal text-muted-foreground">
                {selectedVideo.subtitles.length}
              </span>
            </h2>
            <span class="text-xs text-muted-foreground">
              {i18n.t("info.updated")}: {formatTime(selectedVideo.updatedAt)}
            </span>
          </div>

          {#if selectedVideo.subtitles.length === 0}
            <EmptyPanel class="min-h-0 px-6 py-10" padded={false}>
              {i18n.t("common.noSubtitles")}
            </EmptyPanel>
          {:else}
            <div class="space-y-3">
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
