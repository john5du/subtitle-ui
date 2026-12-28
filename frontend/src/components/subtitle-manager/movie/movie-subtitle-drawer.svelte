<script lang="ts">
  import { untrack } from "svelte";
  import { ArrowLeft, CaseSensitive } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";
  import { ScrollArea } from "@/components/ui/scroll-area";

  import type { Video } from "@/lib/types";
  import type { SubtitleWorkspaceProps } from "../types";
  import EmptyPanel from "../shared/empty-panel.svelte";
  import MediaExternalLinks from "../shared/media-external-links.svelte";
  import MediaHeading from "../shared/media-heading.svelte";
  import { InlinePending } from "../shared/pending-state";
  import PlaybackStatusMark from "../shared/playback-status-mark.svelte";
  import PosterThumbnail from "../shared/poster-thumbnail.svelte";
  import NormalizeSubtitlesDialog from "../subtitle/dialogs/normalize-subtitles-dialog.svelte";
  import type { NormalizeDialogScope } from "../subtitle/dialogs/normalize-subtitles-types";
  import EmbeddedSubtitlesSummary from "../subtitle/embedded-subtitles-summary.svelte";
  import SubtitleActionButtons from "../subtitle/subtitle-action-buttons.svelte";
  import SubtitleDetailsDialogs from "../subtitle/subtitle-details-dialogs.svelte";
  import SubtitleTrackCard, { trackListClassName } from "../subtitle/subtitle-track-card.svelte";
  import { useSubtitleFileWorkflow } from "../subtitle/use-subtitle-file-workflow.svelte.ts";

  interface MovieSubtitleDrawerProps extends SubtitleWorkspaceProps {
    emptyText: string;
    onBack?: () => void;
    onRefreshVideo?: (video: Video) => Promise<void>;
  }

  let { emptyText, onBack, onRefreshVideo, ...workspace }: MovieSubtitleDrawerProps = $props();
  const { selectedVideo, busy, uploading, subtitleAction, formatTime } = $derived(workspace);
  const workflow = useSubtitleFileWorkflow(() => workspace);

  const i18n = useI18n();
  const movieActionClass = "min-w-0 gap-1.5 px-2 text-xs max-sm:h-auto max-sm:min-h-9 max-sm:whitespace-normal sm:max-md:[&>svg[aria-hidden]]:hidden sm:px-2.5 xl:gap-2 xl:px-4 xl:text-sm";
  let normalizeOpen = $state(false);
  let normalizeScope = $state<NormalizeDialogScope | null>(null);

  let previousVideoId = untrack(() => selectedVideo?.id ?? "");
  $effect(() => {
    const nextVideoId = selectedVideo?.id ?? "";
    if (previousVideoId !== nextVideoId) {
      previousVideoId = nextVideoId;
      normalizeOpen = false;
      normalizeScope = null;
    }
  });

  const selectedMovieTitle = $derived(
    selectedVideo?.title || selectedVideo?.fileName || i18n.t("details.movieManagementTitle")
  );

  $effect(() => {
    const back = onBack;
    if (!back) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        uploading ||
        workflow.actionDialog !== null ||
        normalizeOpen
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
  {#if !selectedVideo}
    <div class="flex min-h-0 flex-1 items-center justify-center p-6">
      <EmptyPanel padded={false}>{emptyText}</EmptyPanel>
    </div>
  {:else}
    <ScrollArea class="min-h-0 flex-1">
      <div class="pb-[max(2rem,env(safe-area-inset-bottom))]">
        <!-- On tablets the back button, poster, identity and links share the first grid row. -->
        <section class="spore-grained border-b border-border bg-card">
          <div class="mx-auto w-full max-w-6xl px-3 pt-[max(0.25rem,env(safe-area-inset-top))] pb-3 sm:px-4 sm:pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-3 sm:max-xl:grid sm:max-xl:items-start sm:max-xl:gap-x-3 sm:max-xl:grid-cols-[auto_4rem_minmax(0,1fr)_auto] sm:max-xl:gap-y-2 xl:px-6 xl:py-4">
            <div class="mb-1 flex flex-wrap items-center justify-between gap-1.5 sm:max-xl:contents xl:mb-3">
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

            <div class="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 sm:max-xl:contents xl:grid-cols-[7rem_minmax(0,1fr)] xl:gap-x-5 xl:gap-y-3">
              <div class="cinema-poster-frame overflow-hidden rounded-card bg-surface-subtle sm:row-span-2 sm:max-xl:col-start-2 sm:max-xl:row-start-1 xl:self-center">
                <PosterThumbnail
                  src={selectedVideo.posterUrl}
                  class="aspect-[2/3] w-full rounded-none border-0"
                  imageClass="h-full w-full"
                  sizes="(max-width: 639px) 56px, (max-width: 1279px) 64px, 112px"
                />
              </div>

              <div class="min-w-0 sm:max-xl:col-start-3 sm:max-xl:row-start-1 xl:self-end">
                <MediaHeading
                  title={selectedMovieTitle}
                  secondaryTitle={selectedVideo.originalTitle}
                  year={selectedVideo.year}
                  path={selectedVideo.path}
                >
                  <PlaybackStatusMark playback={selectedVideo.playback} variant="pill" />
                  {#if selectedVideo.subtitles.length === 0}
                    <Badge variant="warning">{i18n.t("movie.missingSubtitle")}</Badge>
                  {:else}
                    <Badge variant="secondary">
                      {i18n.t("tv.subtitleCount", { count: selectedVideo.subtitles.length })}
                    </Badge>
                  {/if}
                  {#if workflow.canPlayPreview}
                    <EmbeddedSubtitlesSummary videoId={selectedVideo.id} />
                  {/if}
                </MediaHeading>
              </div>

              <!-- Primary & Secondary Action Bar -->
              <div class="col-span-2 grid grid-cols-2 items-center gap-1.5 max-sm:[&>button:last-of-type:nth-child(odd)]:col-span-2 sm:flex sm:flex-wrap sm:self-start sm:max-xl:col-start-3 xl:col-span-1 xl:gap-2.5">
                <SubtitleActionButtons {workflow} {workspace} buttonClass={movieActionClass} />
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
            <div class={trackListClassName}>
              {#each selectedVideo.subtitles as subtitle (subtitle.id)}
                <SubtitleTrackCard {subtitle} {busy} {subtitleAction} {formatTime} {workflow} />
              {/each}
            </div>
          {/if}
        </div>
      </div>
    </ScrollArea>
  {/if}

  <SubtitleDetailsDialogs {workflow} {workspace} />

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
  h2 {
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }
</style>
