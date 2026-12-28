<script lang="ts">
  import { TriangleExclamationPoint } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { shouldShowSecondaryFileName } from "@/lib/subtitle-manager/media-metadata";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { ScrollArea } from "@/components/ui/scroll-area";

  import type { SubtitleDetailsPanelProps } from "../types";
  import EmptyPanel from "../shared/empty-panel.svelte";
  import { InlinePending } from "../shared/pending-state";
  import EmbeddedSubtitlesSummary from "./embedded-subtitles-summary.svelte";
  import SubtitleActionButtons from "./subtitle-action-buttons.svelte";
  import SubtitleDetailsDialogs from "./subtitle-details-dialogs.svelte";
  import SubtitleTrackCard, { trackListClassName } from "./subtitle-track-card.svelte";
  import { useSubtitleFileWorkflow } from "./use-subtitle-file-workflow.svelte.ts";

  let { emptyText, searchKeyword, ...workspace }: SubtitleDetailsPanelProps = $props();
  const { selectedVideo, busy, subtitleAction, formatTime } = $derived(workspace);
  const i18n = useI18n();
  let flashSubtitleList = $state(false);

  function triggerSubtitleListFlash() {
    flashSubtitleList = false;
    window.requestAnimationFrame(() => {
      flashSubtitleList = true;
      window.setTimeout(() => (flashSubtitleList = false), 900);
    });
  }

  const workflow = useSubtitleFileWorkflow(() => workspace, triggerSubtitleListFlash);
  const videoDisplayTitle = $derived((selectedVideo?.title || selectedVideo?.fileName || "").trim());
  const showSecondaryFileName = $derived(
    shouldShowSecondaryFileName(selectedVideo?.title, selectedVideo?.fileName)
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
                  {#if workflow.canPlayPreview}
                    <EmbeddedSubtitlesSummary videoId={selectedVideo.id} />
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
              <SubtitleActionButtons {workflow} {workspace} buttonClass="h-8 gap-1.5 px-2 text-xs max-sm:grow sm:px-3" />
              {#if workflow.zipLoading}
                <InlinePending label={i18n.t("details.parsingArchive")} />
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

        <div class={cn("min-h-0 flex-1 overflow-hidden", flashSubtitleList && "animate-highlight-flash")}>
          <ScrollArea class="h-full" viewportClass="overscroll-auto">
            <div class={cn(trackListClassName, "pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] xl:pt-4")}>
              {#if selectedVideo.subtitles.length === 0}
                <EmptyPanel class="col-span-full min-h-0 px-6 py-10" padded={false}>
                  {i18n.t("common.noSubtitles")}
                </EmptyPanel>
              {:else}
                {#each selectedVideo.subtitles as subtitle (subtitle.id)}
                  <SubtitleTrackCard {subtitle} {busy} {subtitleAction} {formatTime} {workflow} />
                {/each}
              {/if}
            </div>
          </ScrollArea>
        </div>
      </div>
    {/if}
  </div>

  <SubtitleDetailsDialogs {workflow} {workspace} {searchKeyword} />
</div>
