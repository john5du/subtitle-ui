<script lang="ts">
  import { untrack } from "svelte";
  import { SvelteURLSearchParams } from "svelte/reactivity";
  import { ArrowLeft, Download } from "@lucide/svelte";

  import type { MissingEpisode, PendingSubtitleAction, SeasonCompleteness, TvSeasonOption, TvSeriesSummary, Video } from "@/lib/types";
  import { useI18n } from "@/lib/i18n";
  import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";
  import { tvSeriesSearchTitle } from "@/lib/subtitle-manager/media-metadata";
  import { emitToast } from "@/lib/toast";
  import { cn } from "@/lib/utils";
  import { Button } from "@/components/ui/button";
  import { ScrollArea } from "@/components/ui/scroll-area";
  import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

  import type { SubtitleDetailsPanelProps } from "../types";
  import { InlinePending, PanelLoadingOverlay } from "../shared/pending-state";
  import PlaybackStatusMark from "../shared/playback-status-mark.svelte";
  import SubtitleDetailsPanel from "../subtitle/subtitle-details-panel.svelte";
  import { formatSeasonEpisodeText, parseVideoSeasonEpisode } from "./batch-utils";

  interface TvSubtitleManagementPanelProps {
    selectedSeries: TvSeriesSummary | null;
    selectedSeason: string;
    seasonOptions: TvSeasonOption[];
    videos: Video[];
    selectedVideo: Video | null;
    selectedVideoId: string;
    onSelectVideo: (video: Video) => void;
    onSeasonChange: (value: string) => void;
    onUpload: SubtitleDetailsPanelProps["onUpload"];
    onReplace: SubtitleDetailsPanelProps["onReplace"];
    onConvertSubtitle: SubtitleDetailsPanelProps["onConvertSubtitle"];
    onOffsetSubtitle: SubtitleDetailsPanelProps["onOffsetSubtitle"];
    onRemove: SubtitleDetailsPanelProps["onRemove"];
    onPreviewSubtitle: SubtitleDetailsPanelProps["onPreviewSubtitle"];
    onSearchSubHD?: SubtitleDetailsPanelProps["onSearchSubHD"];
    onDownloadSubHD?: SubtitleDetailsPanelProps["onDownloadSubHD"];
    onRefreshVideo?: (video: Video) => Promise<void>;
    onRefreshSeriesVideos?: (seriesPath: string) => Promise<void>;
    formatTime: SubtitleDetailsPanelProps["formatTime"];
    busy: boolean;
    uploading: boolean;
    uploadingMessage: string;
    episodesPending: boolean;
    subtitleAction: PendingSubtitleAction | null;
    variant?: "dialog" | "drawer";
    className?: string;
  }

  let {
    selectedSeries,
    selectedSeason,
    seasonOptions,
    videos,
    selectedVideo,
    selectedVideoId,
    onSelectVideo,
    onSeasonChange: _onSeasonChange,
    onUpload,
    onReplace,
    onConvertSubtitle,
    onOffsetSubtitle,
    onRemove,
    onPreviewSubtitle,
    onSearchSubHD,
    onDownloadSubHD,
    onRefreshVideo: _onRefreshVideo,
    onRefreshSeriesVideos: _onRefreshSeriesVideos,
    formatTime,
    busy,
    uploading,
    uploadingMessage,
    episodesPending,
    subtitleAction,
    variant = "dialog",
    className
  }: TvSubtitleManagementPanelProps = $props();

  const WIDE_WORKSPACE_MIN_WIDTH = 900;

  const i18n = useI18n();
  let workspaceEl = $state<HTMLDivElement | null>(null);
  let isWide = $state(
    typeof window !== "undefined" ? window.innerWidth >= WIDE_WORKSPACE_MIN_WIDTH : true
  );
  let activeStep = $state<"episodes" | "subtitles">("episodes");
  let completeness = $state<SeasonCompleteness | null>(null);
  let completenessLoading = $state(false);
  let searching = $state(false);

  const useWideLayout = $derived(variant === "drawer" && isWide);
  const seriesKey = $derived(selectedSeries?.key ?? "");
  const seriesPath = $derived(selectedSeries?.path ?? "");

  $effect(() => {
    if (variant !== "drawer") {
      isWide = false;
      return;
    }
    const el = workspaceEl;
    if (!el) return;
    const syncWidth = (width: number) => {
      if (!Number.isFinite(width) || width <= 0) return;
      isWide = width >= WIDE_WORKSPACE_MIN_WIDTH;
    };
    syncWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? el.clientWidth;
      syncWidth(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  });

  const selectedSeasonLabel = $derived(
    seasonOptions.find((option) => option.value === selectedSeason)?.label || i18n.t("tv.selectSeason")
  );

  const seasonNumber = $derived.by<number | null>(() => {
    const option = seasonOptions.find((item) => item.value === selectedSeason);
    if (typeof option?.season === "number" && Number.isFinite(option.season)) {
      return option.season;
    }
    const match = String(selectedSeason || "").match(/(\d{1,2})/);
    if (!match) {
      return null;
    }
    const n = Number.parseInt(match[1], 10);
    return Number.isFinite(n) ? n : null;
  });

  const searchKeyword = $derived.by(() => {
    if (!selectedVideo) {
      return "";
    }
    const parsed = parseVideoSeasonEpisode(selectedVideo);
    const series = (
      tvSeriesSearchTitle(selectedSeries) ||
      selectedVideo.seriesOriginalTitle ||
      selectedVideo.seriesTitle ||
      selectedVideo.title ||
      ""
    ).trim();
    const episodeCode = parsed ? formatSeasonEpisodeText(parsed.season, parsed.episode) : "";
    return `${series} ${episodeCode}`.trim();
  });

  let completenessAbortController: AbortController | null = null;
  let completenessGeneration = 0;

  async function refreshCompleteness(
    target: { key: string; path: string; season: number },
    options: { clearBeforeFetch?: boolean } = {}
  ) {
    completenessAbortController?.abort();
    const controller = new AbortController();
    completenessAbortController = controller;
    const generation = ++completenessGeneration;

    if (options.clearBeforeFetch) {
      completeness = null;
    }
    completenessLoading = true;
    try {
      const params = new SvelteURLSearchParams();
      if (target.key) {
        params.set("key", target.key);
      }
      if (target.path) {
        params.set("path", target.path);
      }
      params.set("season", String(target.season));
      const payload = await requestPayload<SeasonCompleteness>(`/api/tv/series/completeness?${params.toString()}`, {
        signal: controller.signal
      });
      if (controller.signal.aborted || generation !== completenessGeneration) {
        return;
      }
      completeness = payload;
    } catch (error) {
      if (controller.signal.aborted || generation !== completenessGeneration) {
        return;
      }
      completeness = null;
      if (error instanceof ApiRequestError && (error.status === 503 || error.status === 404)) {
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      emitToast({
        level: "error",
        message: untrack(() => i18n.t("error.completenessFailed")),
        detail: message
      });
    } finally {
      if (generation === completenessGeneration) {
        completenessLoading = false;
        if (completenessAbortController === controller) {
          completenessAbortController = null;
        }
      }
    }
  }

  let previousSeriesPath = untrack(() => seriesPath);
  $effect.pre(() => {
    const path = seriesPath;
    if (previousSeriesPath !== path) {
      previousSeriesPath = path;
      activeStep = "episodes";
    }
  });

  $effect(() => {
    const key = seriesKey;
    const path = seriesPath;
    const season = seasonNumber;
    if ((!key && !path) || season === null) {
      completenessAbortController?.abort();
      completenessAbortController = null;
      completenessGeneration += 1;
      completeness = null;
      completenessLoading = false;
      return;
    }
    untrack(() => {
      void refreshCompleteness({ key, path, season }, { clearBeforeFetch: true });
    });
    return () => {
      completenessAbortController?.abort();
      completenessAbortController = null;
      completenessGeneration += 1;
    };
  });

  function handleStepChange(value: string) {
    activeStep = value === "subtitles" ? "subtitles" : "episodes";
  }

  function handleEpisodeSelect(video: Video) {
    onSelectVideo(video);
    activeStep = "subtitles";
  }

  async function handleSonarrSearch(options: { allMissing?: boolean; episodes?: number[] }) {
    if ((!seriesKey && !seriesPath) || seasonNumber === null || searching) {
      return;
    }
    const target = { key: seriesKey, path: seriesPath, season: seasonNumber };
    const startGeneration = completenessGeneration;
    searching = true;
    try {
      await requestPayload("/api/tv/series/sonarr/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: target.key,
          path: target.path,
          season: target.season,
          allMissing: Boolean(options.allMissing),
          episodes: options.episodes ?? []
        })
      });
      emitToast({
        level: "success",
        message: i18n.t("tv.completeness.searchQueued"),
        detail: i18n.t("tv.completeness.rescanHint")
      });
      if (startGeneration === completenessGeneration) {
        await refreshCompleteness(target);
      }
    } catch (error) {
      emitToast({
        level: "error",
        message: i18n.t("tv.completeness.searchFailed"),
        detail: error instanceof Error ? error.message : String(error)
      });
    } finally {
      searching = false;
    }
  }

  const showCompleteness = $derived(Boolean(completeness?.enabled));
  const missing = $derived(completeness?.missing ?? []);
  const canDownloadMissing = $derived(Boolean(showCompleteness && completeness?.matched && missing.length > 0));

  type EpisodeListItem =
    | {
        kind: "missing";
        key: string;
        missing: MissingEpisode;
        episode: number;
        episodeCode: string;
        title: string;
      }
    | {
        kind: "local";
        key: string;
        video: Video;
        episode: number;
        episodeCode: string;
        active: boolean;
        itemBusy: boolean;
      };

  const episodeListItems = $derived.by<EpisodeListItem[]>(() => {
    const localEpisodeNumbers: number[] = [];
    const items: EpisodeListItem[] = videos.map((video): EpisodeListItem => {
      const parsed = parseVideoSeasonEpisode(video);
      const episode = typeof parsed?.episode === "number" ? parsed.episode : Number.POSITIVE_INFINITY;
      if (Number.isFinite(episode)) {
        localEpisodeNumbers.push(episode);
      }
      return {
        kind: "local",
        key: video.id,
        video,
        episode,
        episodeCode: parsed ? formatSeasonEpisodeText(parsed.season, parsed.episode) : "-",
        active: selectedVideoId === video.id,
        itemBusy: subtitleAction?.videoId === video.id
      };
    });
    for (const item of missing) {
      if (localEpisodeNumbers.includes(item.episode)) {
        continue;
      }
      items.push({
        kind: "missing",
        key: `missing-${item.sonarrEpisodeId || item.episode}`,
        missing: item,
        episode: item.episode,
        episodeCode:
          seasonNumber !== null
            ? formatSeasonEpisodeText(seasonNumber, item.episode)
            : `E${String(item.episode).padStart(2, "0")}`,
        title: item.title?.trim() || i18n.t("tv.completeness.missingEpisode")
      });
    }
    items.sort((a, b) => {
      if (a.episode !== b.episode) {
        return a.episode - b.episode;
      }
      if (a.kind === b.kind) {
        return 0;
      }
      return a.kind === "local" ? -1 : 1;
    });
    return items;
  });
</script>

{#snippet episodesPane()}
  <div class="flex h-full min-h-0 flex-col">
    <!-- Compact episode list header + Sonarr completeness -->
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
      <div class="flex items-center gap-2">
        <span class="text-xs font-semibold text-foreground">{i18n.t("tv.episodesHeading")}</span>
        <span class="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {videos.length}
        </span>
      </div>

      {#if showCompleteness}
        {#if completenessLoading}
          <span class="text-[11px] text-muted-foreground">{i18n.t("tv.completeness.loading")}</span>
        {:else if !completeness?.matched}
          <span class="text-[11px] text-muted-foreground">{i18n.t("tv.completeness.unmatched")}</span>
        {:else if completeness?.complete}
          <span class="surface-status-success rounded-full border px-2 py-0.5 text-[11px] font-medium">
            {i18n.t("tv.completeness.complete")}
          </span>
        {:else if missing.length > 0}
          <div class="flex items-center gap-1.5">
            <span class="surface-status-warning rounded-full border px-2 py-0.5 text-[11px] font-medium">
              {i18n.t("tv.completeness.missing", { count: String(missing.length) })}
            </span>
            {#if canDownloadMissing}
              <Button
                type="button"
                size="sm"
                variant="outline"
                class="h-6 gap-1 px-2 text-[11px]"
                disabled={busy || searching || episodesPending}
                onclick={() => void handleSonarrSearch({ allMissing: true })}
              >
                <Download class="h-3 w-3" />
                <span>{i18n.t("tv.completeness.downloadMissing")}</span>
              </Button>
            {/if}
          </div>
        {/if}
      {/if}
    </div>

    {#if episodesPending}
      <div class="shrink-0 border-b border-border/60 px-4 py-2">
        <InlinePending label={i18n.t("tv.loadingEpisodes")} />
      </div>
    {/if}

    <div class="relative min-h-0 flex-1 overflow-hidden">
      <ScrollArea class={cn("h-full", episodesPending && "is-pending")}>
        <ul class="space-y-1 p-2.5">
          {#each episodeListItems as item (item.key)}
            {#if item.kind === "missing"}
              <li>
                <div
                  class="flex w-full items-center gap-2.5 rounded-lg border border-dashed border-border/70 px-3 py-2.5 text-left opacity-75"
                  aria-disabled="true"
                >
                  <div class="min-w-0 flex-1 space-y-0.5">
                    <div class="flex items-center gap-1.5">
                      <span class="font-mono text-xs font-medium tabular-nums text-muted-foreground">{item.episodeCode}</span>
                      <span class="surface-status-warning rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-none">
                        {i18n.t("tv.completeness.missingBadge")}
                      </span>
                    </div>
                    <div class="truncate text-sm text-muted-foreground">{item.title}</div>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    class="h-7 w-7 shrink-0"
                    disabled={busy || searching || episodesPending}
                    title={i18n.t("tv.completeness.downloadEpisode", { episode: String(item.episode).padStart(2, "0") })}
                    aria-label={i18n.t("tv.completeness.downloadEpisode", { episode: String(item.episode).padStart(2, "0") })}
                    onclick={() => void handleSonarrSearch({ episodes: [item.episode] })}
                  >
                    <Download class="h-3.5 w-3.5" />
                  </Button>
                </div>
              </li>
            {:else}
              <li>
                <button
                  type="button"
                  onclick={() => handleEpisodeSelect(item.video)}
                  disabled={busy || episodesPending}
                  class={cn(
                    "focus-ring-inset surface-transition relative w-full rounded-lg px-3 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60",
                    item.active
                      ? "bg-selection text-selection-foreground shadow-sm"
                      : "bg-transparent hover:bg-surface-subtle/80",
                    item.itemBusy && "is-pending"
                  )}
                  aria-pressed={item.active}
                >
                  {#if item.active}
                    <span class="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary" aria-hidden="true"></span>
                  {/if}
                  <div class="flex items-start justify-between gap-2.5">
                    <div class="min-w-0 space-y-0.5">
                      <div class="flex items-center gap-1.5">
                        <span
                          class={cn(
                            "font-mono text-xs font-semibold tabular-nums",
                            item.active ? "text-selection-foreground" : "text-muted-foreground"
                          )}
                        >
                          {item.episodeCode}
                        </span>
                        <PlaybackStatusMark playback={item.video.playback} variant="pill" />
                      </div>
                      <div class={cn("line-clamp-2 break-words text-sm font-medium leading-snug", item.active ? "text-foreground" : "text-foreground/90")}>
                        {item.video.title || "-"}
                      </div>
                    </div>
                    <div class="shrink-0 pt-0.5 text-right">
                      {#if item.video.subtitles.length === 0}
                        <span class="surface-status-warning inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium">
                          {i18n.t("movie.missingSubtitle")}
                        </span>
                      {:else}
                        <span class="rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                          {i18n.t("movie.subtitleTrackCount", { count: item.video.subtitles.length })}
                        </span>
                      {/if}
                    </div>
                  </div>
                </button>
              </li>
            {/if}
          {/each}

          {#if episodeListItems.length === 0}
            <li class="px-4 py-10 text-center text-sm text-muted-foreground">
              {i18n.t("tv.noEpisodesInSeason", { season: selectedSeasonLabel })}
            </li>
          {/if}
        </ul>
      </ScrollArea>
      {#if episodesPending}
        <PanelLoadingOverlay label={i18n.t("tv.refreshingEpisodes")} />
      {/if}
    </div>
  </div>
{/snippet}

{#snippet subtitlesPane()}
  <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
    <SubtitleDetailsPanel
      {selectedVideo}
      emptyText={i18n.t("tv.selectEpisodeEmpty")}
      {onUpload}
      {onReplace}
      {onConvertSubtitle}
      {onOffsetSubtitle}
      {onRemove}
      {onPreviewSubtitle}
      {onSearchSubHD}
      {onDownloadSubHD}
      {formatTime}
      {busy}
      {uploading}
      {uploadingMessage}
      {subtitleAction}
      showSearchLinks={true}
      {searchKeyword}
    />
  </div>
{/snippet}

<div bind:this={workspaceEl} class={cn("tv-workspace flex h-full w-full min-h-0 flex-col overflow-hidden", className)}>
  {#if !useWideLayout}
    <div class={cn("shrink-0 border-b border-border/70 px-4", variant === "drawer" ? "py-2" : "py-3")}>
      <Tabs value={activeStep} onValueChange={handleStepChange}>
        <TabsList class={cn("w-full", variant !== "drawer" && "sm:max-w-[360px]")}>
          <TabsTrigger value="episodes" class="h-7 flex-1">
            {i18n.t("tv.stepEpisodes")}
          </TabsTrigger>
          <TabsTrigger value="subtitles" class="h-7 flex-1">
            {i18n.t("tv.stepSubtitles")}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  {/if}

  <div class={cn("flex min-h-0 flex-1 overflow-hidden", useWideLayout ? "flex-row gap-6 pt-2" : "flex-col")}>
    {#if useWideLayout || activeStep === "episodes"}
      <div
        class={cn(
          "flex h-full min-h-0 flex-col overflow-hidden",
          useWideLayout ? "w-[290px] shrink-0 rounded-xl bg-sidebar/55 xl:w-[320px]" : "flex-1"
        )}
      >
        {@render episodesPane()}
      </div>
    {/if}

    {#if useWideLayout || activeStep === "subtitles"}
      <div class="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {#if !useWideLayout}
          <div class="shrink-0 border-b border-border/70 px-3 py-2">
            <Button type="button" variant="ghost" size="sm" class="h-8 gap-1 px-2" onclick={() => (activeStep = "episodes")}>
              <ArrowLeft class="h-4 w-4" />
              {i18n.t("tv.backToEpisodes")}
            </Button>
          </div>
        {/if}
        {@render subtitlesPane()}
      </div>
    {/if}
  </div>
</div>
