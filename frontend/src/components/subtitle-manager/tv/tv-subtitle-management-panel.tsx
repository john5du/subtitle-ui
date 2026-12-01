import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";

import type { MissingEpisode, PendingSubtitleAction, SeasonCompleteness, TvSeasonOption, TvSeriesSummary, Video } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";
import { tvSeriesSearchTitle } from "@/lib/subtitle-manager/media-metadata";
import { emitToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import type { SubtitleDetailsPanelProps } from "../types";
import { InlinePending, PanelLoadingOverlay } from "../shared/pending-state";
import { PlaybackStatusMark } from "../shared/playback-status-mark";
import { SubtitleDetailsPanel } from "../subtitle/subtitle-details-panel";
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

export function TvSubtitleManagementPanel({
  selectedSeries,
  selectedSeason,
  seasonOptions,
  videos,
  selectedVideo,
  selectedVideoId,
  onSelectVideo,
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
  variant = "dialog",
  className
}: TvSubtitleManagementPanelProps) {
  const { t } = useI18n();
  const [activeStep, setActiveStep] = useState<"episodes" | "subtitles">("episodes");
  const [completeness, setCompleteness] = useState<SeasonCompleteness | null>(null);
  const [completenessLoading, setCompletenessLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  const selectedSeasonLabel = seasonOptions.find((option) => option.value === selectedSeason)?.label || t("tv.selectSeason");
  const seasonNumber = useMemo(() => {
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
  }, [seasonOptions, selectedSeason]);

  const searchKeyword = useMemo(() => {
    if (!selectedVideo) {
      return "";
    }
    const parsed = parseVideoSeasonEpisode(selectedVideo);
    const series = (tvSeriesSearchTitle(selectedSeries) || selectedVideo.seriesOriginalTitle || selectedVideo.seriesTitle || selectedVideo.title || "").trim();
    const episodeCode = parsed ? formatSeasonEpisodeText(parsed.season, parsed.episode) : "";
    return `${series} ${episodeCode}`.trim();
  }, [selectedSeries, selectedVideo]);

  const refreshCompleteness = useCallback(async (signal?: AbortSignal) => {
    if (!selectedSeries || seasonNumber === null) {
      setCompleteness(null);
      return;
    }
    setCompletenessLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedSeries.key) {
        params.set("key", selectedSeries.key);
      }
      if (selectedSeries.path) {
        params.set("path", selectedSeries.path);
      }
      params.set("season", String(seasonNumber));
      const payload = await requestPayload<SeasonCompleteness>(`/api/tv/series/completeness?${params.toString()}`, { signal });
      if (signal?.aborted) {
        return;
      }
      setCompleteness(payload);
    } catch (error) {
      if (signal?.aborted) {
        return;
      }
      setCompleteness(null);
      if (error instanceof ApiRequestError && (error.status === 503 || error.status === 404)) {
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      emitToast({
        level: "error",
        message: t("error.completenessFailed"),
        detail: message
      });
    } finally {
      if (!signal?.aborted) {
        setCompletenessLoading(false);
      }
    }
  }, [selectedSeries, seasonNumber, t]);

  const [previousSeriesPath, setPreviousSeriesPath] = useState(selectedSeries?.path);
  if (previousSeriesPath !== selectedSeries?.path) {
    setPreviousSeriesPath(selectedSeries?.path);
    setActiveStep("episodes");
  }

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Start the cancellable Sonarr request and expose its loading state.
    void refreshCompleteness(controller.signal);
    return () => controller.abort();
  }, [refreshCompleteness]);

  function handleStepChange(value: string) {
    setActiveStep(value === "subtitles" ? "subtitles" : "episodes");
  }

  function handleEpisodeSelect(video: Video) {
    onSelectVideo(video);
    setActiveStep("subtitles");
  }

  async function handleSonarrSearch(options: { allMissing?: boolean; episodes?: number[] }) {
    if (!selectedSeries || seasonNumber === null || searching) {
      return;
    }
    setSearching(true);
    try {
      await requestPayload("/api/tv/series/sonarr/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: selectedSeries.key,
          path: selectedSeries.path,
          season: seasonNumber,
          allMissing: Boolean(options.allMissing),
          episodes: options.episodes ?? []
        })
      });
      emitToast({
        level: "success",
        message: t("tv.completeness.searchQueued"),
        detail: t("tv.completeness.rescanHint")
      });
      await refreshCompleteness();
    } catch (error) {
      emitToast({
        level: "error",
        message: t("tv.completeness.searchFailed"),
        detail: error instanceof Error ? error.message : String(error)
      });
    } finally {
      setSearching(false);
    }
  }

  const showCompleteness = Boolean(completeness?.enabled);
  const missing = useMemo(() => completeness?.missing ?? [], [completeness?.missing]);
  const canDownloadMissing = showCompleteness && completeness?.matched && missing.length > 0;

  type EpisodeListItem =
    | { kind: "local"; video: Video; episode: number }
    | { kind: "missing"; missing: MissingEpisode; episode: number };

  const episodeListItems = useMemo<EpisodeListItem[]>(() => {
    const localEpisodeNumbers = new Set<number>();
    const items: EpisodeListItem[] = videos.map((video) => {
      const parsed = parseVideoSeasonEpisode(video);
      const episode = typeof parsed?.episode === "number" ? parsed.episode : Number.POSITIVE_INFINITY;
      if (Number.isFinite(episode)) {
        localEpisodeNumbers.add(episode);
      }
      return { kind: "local", video, episode };
    });
    for (const item of missing) {
      if (localEpisodeNumbers.has(item.episode)) {
        continue;
      }
      items.push({ kind: "missing", missing: item, episode: item.episode });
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
  }, [missing, videos]);

  const episodesPane = (
    <div className="flex h-full min-h-0 flex-col">
      {/* Compact episode list header + Sonarr completeness */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground">{t("tv.episodesHeading")}</span>
          <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            {videos.length}
          </span>
        </div>

        {showCompleteness ? (
          completenessLoading ? (
            <span className="text-[11px] text-muted-foreground">{t("tv.completeness.loading")}</span>
          ) : !completeness?.matched ? (
            <span className="text-[11px] text-muted-foreground">{t("tv.completeness.unmatched")}</span>
          ) : completeness.complete ? (
            <span className="surface-status-success rounded-full border px-2 py-0.5 text-[11px] font-medium">
              {t("tv.completeness.complete")}
            </span>
          ) : missing.length > 0 ? (
            <div className="flex items-center gap-1.5">
              <span className="surface-status-warning rounded-full border px-2 py-0.5 text-[11px] font-medium">
                {t("tv.completeness.missing", { count: String(missing.length) })}
              </span>
              {canDownloadMissing ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 gap-1 px-2 text-[11px]"
                  disabled={busy || searching || episodesPending}
                  onClick={() => void handleSonarrSearch({ allMissing: true })}
                >
                  <Download className="h-3 w-3" />
                  <span>{t("tv.completeness.downloadMissing")}</span>
                </Button>
              ) : null}
            </div>
          ) : null
        ) : null}
      </div>

      {episodesPending ? (
        <div className="shrink-0 border-b border-border/60 px-4 py-2">
          <InlinePending label={t("tv.loadingEpisodes")} />
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <ScrollArea className={cn("h-full", episodesPending && "is-pending")}>
          <ul className="space-y-1 p-2.5">
            {episodeListItems.map((item) => {
              if (item.kind === "missing") {
                const episodeCode =
                  seasonNumber !== null
                    ? formatSeasonEpisodeText(seasonNumber, item.episode)
                    : `E${String(item.episode).padStart(2, "0")}`;
                const title = item.missing.title?.trim() || t("tv.completeness.missingEpisode");
                return (
                  <li key={`missing-${item.missing.sonarrEpisodeId || item.episode}`}>
                    <div
                      className="flex w-full items-center gap-2.5 rounded-lg border border-dashed border-border/70 px-3 py-2.5 text-left opacity-75"
                      aria-disabled="true"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">{episodeCode}</span>
                          <span className="surface-status-warning rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-none">
                            {t("tv.completeness.missingBadge")}
                          </span>
                        </div>
                        <div className="truncate text-sm text-muted-foreground">{title}</div>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="h-7 w-7 shrink-0"
                        disabled={busy || searching || episodesPending}
                        title={t("tv.completeness.downloadEpisode", { episode: String(item.episode).padStart(2, "0") })}
                        aria-label={t("tv.completeness.downloadEpisode", { episode: String(item.episode).padStart(2, "0") })}
                        onClick={() => void handleSonarrSearch({ episodes: [item.episode] })}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              }

              const video = item.video;
              const active = selectedVideoId === video.id;
              const itemBusy = subtitleAction?.videoId === video.id;
              const parsed = parseVideoSeasonEpisode(video);
              const episodeCode = parsed ? formatSeasonEpisodeText(parsed.season, parsed.episode) : "-";
              return (
                <li key={video.id}>
                  <button
                    type="button"
                    onClick={() => handleEpisodeSelect(video)}
                    disabled={busy || episodesPending}
                    className={cn(
                      "focus-ring-inset surface-transition relative w-full rounded-lg px-3 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60",
                      active
                        ? "bg-selection text-selection-foreground shadow-sm"
                        : "bg-transparent hover:bg-surface-subtle/80",
                      itemBusy && "is-pending"
                    )}
                    aria-pressed={active}
                  >
                    {active ? (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary" aria-hidden />
                    ) : null}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "font-mono text-xs font-semibold tabular-nums",
                              active ? "text-selection-foreground" : "text-muted-foreground"
                            )}
                          >
                            {episodeCode}
                          </span>
                          <PlaybackStatusMark playback={video.playback} variant="pill" />
                        </div>
                        <div className={cn("line-clamp-2 break-words text-sm font-medium leading-snug", active ? "text-foreground" : "text-foreground/90")}>
                          {video.title || "-"}
                        </div>
                      </div>
                      <div className="shrink-0 pt-0.5 text-right">
                        {video.subtitles.length === 0 ? (
                          <span className="surface-status-warning inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium">
                            {t("movie.missingSubtitle")}
                          </span>
                        ) : (
                          <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                            {t("movie.subtitleTrackCount", { count: video.subtitles.length })}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}

            {episodeListItems.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                {t("tv.noEpisodesInSeason", { season: selectedSeasonLabel })}
              </li>
            )}
          </ul>
        </ScrollArea>
        {episodesPending && <PanelLoadingOverlay label={t("tv.refreshingEpisodes")} />}
      </div>
    </div>
  );

  const subtitlesPane = (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <SubtitleDetailsPanel
        selectedVideo={selectedVideo}
        emptyText={t("tv.selectEpisodeEmpty")}
        showBack={false}
        onBack={() => {}}
        infoRows={[]}
        onUpload={onUpload}
        onReplace={onReplace}
        onConvertSubtitle={onConvertSubtitle}
        onOffsetSubtitle={onOffsetSubtitle}
        onRemove={onRemove}
        onPreviewSubtitle={onPreviewSubtitle}
        onSearchSubHD={onSearchSubHD}
        onDownloadSubHD={onDownloadSubHD}
        formatTime={formatTime}
        busy={busy}
        uploading={uploading}
        uploadingMessage={uploadingMessage}
        subtitleAction={subtitleAction}
        showSearchLinks={true}
        searchKeyword={searchKeyword}
        showMediaType={false}
        showMetadata={false}
        showMetaSection={false}
        showPanelTitle={false}
        showSubtitleListCaption={false}
        embedded
      />
    </div>
  );

  if (variant === "drawer") {
    return (
      <div className={cn("tv-workspace flex h-full w-full min-h-0 flex-col overflow-hidden", className)}>
        <div className="tv-workspace-wide min-h-0 flex-1 gap-6 overflow-hidden pt-2">
          <div className="flex h-full min-h-0 w-[290px] shrink-0 flex-col overflow-hidden rounded-xl bg-sidebar/55 xl:w-[320px]">
            {episodesPane}
          </div>
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">{subtitlesPane}</div>
        </div>

        <div className="tv-workspace-narrow min-h-0 flex-1 flex-col overflow-hidden">
          <Tabs value={activeStep} onValueChange={handleStepChange} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="shrink-0 border-b border-border/70 px-4 py-2">
              <TabsList className="h-9 w-full">
                <TabsTrigger value="episodes" className="h-full flex-1">
                  {t("tv.stepEpisodes")}
                </TabsTrigger>
                <TabsTrigger value="subtitles" className="h-full flex-1">
                  {t("tv.stepSubtitles")}
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="episodes" className="m-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden">
              {episodesPane}
            </TabsContent>

            <TabsContent value="subtitles" className="m-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden">
              <div className="shrink-0 border-b border-border/70 px-3 py-2">
                <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2" onClick={() => setActiveStep("episodes")}>
                  <ArrowLeft className="h-4 w-4" />
                  {t("tv.backToEpisodes")}
                </Button>
              </div>
              {subtitlesPane}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("tv-workspace flex h-full w-full min-h-0 flex-col overflow-hidden", className)}>
      <Tabs value={activeStep} onValueChange={handleStepChange} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0 border-b border-border/70 px-4 py-3">
          <TabsList className="h-9 w-full sm:max-w-[360px]">
            <TabsTrigger value="episodes" className="h-full flex-1">
              {t("tv.stepEpisodes")}
            </TabsTrigger>
            <TabsTrigger value="subtitles" className="h-full flex-1">
              {t("tv.stepSubtitles")}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="episodes" className="m-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden">
          {episodesPane}
        </TabsContent>

        <TabsContent value="subtitles" className="m-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden">
          <div className="shrink-0 border-b border-border/70 px-3 py-2">
            <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2" onClick={() => setActiveStep("episodes")}>
              <ArrowLeft className="h-4 w-4" />
              {t("tv.backToEpisodes")}
            </Button>
          </div>
          {subtitlesPane}
        </TabsContent>
      </Tabs>
    </div>
  );
}
