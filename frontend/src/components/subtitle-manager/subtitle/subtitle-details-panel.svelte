<script lang="ts">
  import { untrack } from "svelte";
  import { TriangleExclamationPoint, ExternalLink, Play, Search, CloudUpload } from "@lucide/svelte";

  import { useJellyfinEnabled } from "@/hooks/use-jellyfin-enabled.svelte.ts";
  import { useI18n } from "@/lib/i18n";
  import { shouldShowSecondaryFileName } from "@/lib/subtitle-manager/media-metadata";
  import { buildSubtitleSearchLinks, buildSubtitleSearchLinksByKeyword } from "@/lib/subtitle-search";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { Button, buttonVariants } from "@/components/ui/button";
  import { ScrollArea } from "@/components/ui/scroll-area";

  import type { SubtitleDetailsPanelProps } from "../types";
  import EmptyPanel from "../shared/empty-panel.svelte";
  import { InlinePending, SpinnerIcon } from "../shared/pending-state";
  import DeleteSubtitleDialog from "./dialogs/delete-subtitle-dialog.svelte";
  import EmbeddedSubtitlesSummary from "./embedded-subtitles-summary.svelte";
  import SubtitleDetailsDialogs from "./subtitle-details-dialogs.svelte";
  import SubtitleTrackCard, { trackListClassName } from "./subtitle-track-card.svelte";
  import {
    ACCEPTED_SUBTITLE_UPLOAD_TYPES,
    useSubtitleFileWorkflow
  } from "./use-subtitle-file-workflow.svelte.ts";

  let {
    selectedVideo,
    emptyText,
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
    subtitleAction,
    showSearchLinks,
    searchKeyword,
    showUploadButton = true
  }: SubtitleDetailsPanelProps = $props();

  const i18n = useI18n();
  const jellyfin = useJellyfinEnabled();
  let flashSubtitleList = $state(false);
  let downloadDialogOpen = $state(false);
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
    }
  });

  $effect(() => {
    if (!canPlayPreview && playPreviewOpen) {
      playPreviewOpen = false;
    }
  });

  function triggerSubtitleListFlash() {
    flashSubtitleList = false;
    window.requestAnimationFrame(() => {
      flashSubtitleList = true;
      window.setTimeout(() => (flashSubtitleList = false), 900);
    });
  }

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
    confirmReplace: true,
    onMutationSuccess: triggerSubtitleListFlash
  });

  $effect(() => {
    workflow.setUploadInputNode(uploadInputEl);
    return () => workflow.setUploadInputNode(null);
  });

  export function openUploadPicker() {
    workflow.openUploadPicker();
  }

  const searchLinks = $derived.by(() => {
    if (searchKeyword && searchKeyword.trim()) {
      return buildSubtitleSearchLinksByKeyword(searchKeyword);
    }
    if (!selectedVideo) {
      return null;
    }
    return buildSubtitleSearchLinks(selectedVideo);
  });

  const videoDisplayTitle = $derived((selectedVideo?.title || selectedVideo?.fileName || "").trim());
  const showSecondaryFileName = $derived(
    shouldShowSecondaryFileName(selectedVideo?.title, selectedVideo?.fileName)
  );
  const uploadPending = $derived(subtitleAction?.kind === "upload" && subtitleAction.videoId === selectedVideo?.id);
  const downloadPending = $derived(subtitleAction?.kind === "download" && subtitleAction.videoId === selectedVideo?.id);

  const searchActionItems = $derived(
    showSearchLinks && !canAutoDownload && searchLinks
      ? [
          { label: i18n.t("download.openSubHDSearch"), href: searchLinks.subhd },
          { label: i18n.t("download.openZimuku"), href: searchLinks.zimuku }
        ]
      : []
  );

  const hasActionToolbar = $derived(
    Boolean(selectedVideo) ||
      showUploadButton ||
      canAutoDownload ||
      searchActionItems.length > 0 ||
      workflow.zipLoading ||
      Boolean(workflow.zipPickError)
  );
</script>

<div class="flex h-full w-full min-h-0 flex-col bg-background">
  <div class="flex min-h-0 flex-1 flex-col">
    {#if !selectedVideo}
      <div class="flex flex-1 items-center justify-center p-6">
        <EmptyPanel padded={false}>{emptyText}</EmptyPanel>
      </div>
    {:else}
      <div class="flex min-h-0 flex-1 flex-col">
        <input
          bind:this={uploadInputEl}
          type="file"
          accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
          class="hidden"
          tabindex={-1}
          aria-hidden="true"
          onchange={workflow.onUploadFileChange}
        />

        {#if hasActionToolbar}
          <div class="shrink-0 border-b border-border/80 bg-background pb-2.5 xl:pb-4">
            <div class="flex w-full flex-col gap-2 xl:gap-3">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5 xl:gap-2">
                    <h3 class="line-clamp-2 min-w-0 wrap-anywhere text-base font-medium text-foreground" title={videoDisplayTitle || undefined}>
                      {videoDisplayTitle}
                    </h3>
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
                  {#if showSecondaryFileName}
                    <p class="mt-1 truncate font-mono text-xs text-foreground-subtle" title={selectedVideo.fileName}>
                      {selectedVideo.fileName}
                    </p>
                  {/if}
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 xl:gap-2">
                {#if canAutoDownload}
                  <Button
                    type="button"
                    size="sm"
                    class="h-8 gap-1.5 px-2 text-xs max-sm:grow sm:px-3"
                    disabled={busy || workflow.zipLoading || !selectedVideo}
                    onclick={() => (downloadDialogOpen = true)}
                  >
                    {#if downloadPending}
                      <SpinnerIcon class="h-3.5 w-3.5" />
                    {:else}
                      <Search class="h-3.5 w-3.5" />
                    {/if}
                    <span>{downloadPending ? i18n.t("download.downloading") : i18n.t("details.searchSubhd")}</span>
                  </Button>
                {/if}
                {#if showUploadButton}
                  <Button
                    type="button"
                    size="sm"
                    variant={canAutoDownload ? "outline" : "default"}
                    class="h-8 gap-1.5 px-2 text-xs max-sm:grow sm:px-3"
                    disabled={busy || workflow.zipLoading}
                    onclick={workflow.openUploadPicker}
                  >
                    {#if uploadPending || workflow.zipLoading}
                      <SpinnerIcon class="h-3.5 w-3.5" />
                    {:else}
                      <CloudUpload class="h-3.5 w-3.5" />
                    {/if}
                    <span>{uploadPending ? uploadingMessage || i18n.t("details.uploading") : i18n.t("details.uploadSubtitle")}</span>
                  </Button>
                {/if}
                {#if canPlayPreview}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    class="h-8 gap-1.5 px-2 text-xs max-sm:grow sm:px-3"
                    disabled={busy || !selectedVideo}
                    onclick={() => (playPreviewOpen = true)}
                  >
                    <Play class="h-3.5 w-3.5" />
                    <span>{i18n.t("common.playPreview")}</span>
                  </Button>
                {/if}
                {#if workflow.zipLoading}
                  <InlinePending label={i18n.t("details.parsingArchive")} />
                {/if}
                {#if searchActionItems.length > 0}
                  <div class="ml-auto flex flex-wrap items-center justify-end gap-1.5">
                    {#each searchActionItems as item (item.label)}
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        class={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 gap-1.5 px-2.5 text-xs")}
                      >
                        <ExternalLink class="h-3.5 w-3.5" />
                        <span>{item.label}</span>
                      </a>
                    {/each}
                  </div>
                {/if}
              </div>
              {#if workflow.zipPickError}
                <div class="surface-status-destructive flex items-start gap-2 rounded-lg border p-2.5 text-sm">
                  <TriangleExclamationPoint class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span class="min-w-0 break-words">{workflow.zipPickError}</span>
                </div>
              {/if}
            </div>
          </div>
        {/if}

        <div class={cn("min-h-0 flex-1 overflow-hidden", flashSubtitleList && "animate-highlight-flash")}>
          <ScrollArea class="h-full" viewportClass="overscroll-auto">
            <div class={cn(trackListClassName, "pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] xl:pt-4")}>
              {#if selectedVideo.subtitles.length === 0}
                <EmptyPanel class="col-span-full min-h-0 px-6 py-10" padded={false}>
                  {i18n.t("common.noSubtitles")}
                </EmptyPanel>
              {:else}
                {#each selectedVideo.subtitles as subtitle (subtitle.id)}
                  {const deletePending = $derived(subtitleAction?.kind === "delete" && subtitleAction.subtitleId === subtitle.id)}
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
              {/if}
            </div>
          </ScrollArea>
        </div>
      </div>
    {/if}
  </div>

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
    {showUploadButton}
    {searchKeyword}
    {onPreviewSubtitle}
    {onSearchSubHD}
    {onDownloadSubHD}
  />
</div>
