"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, CaseSensitive, Layers, ListVideo, ListX } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyPanel } from "../shared/empty-panel";
import { MediaExternalLinks } from "../shared/media-external-links";
import { PosterThumbnail } from "../shared/poster-thumbnail";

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
import { NormalizeSubtitlesDialog, type NormalizeDialogScope } from "../subtitle/dialogs/normalize-subtitles-dialog";
import { TvBatchDeleteDialog } from "./tv-batch-delete-dialog";
import { TvSeasonBatchUploadWorkspace } from "./tv-season-batch-upload-dialog";
import { TvSubtitleManagementPanel } from "./tv-subtitle-management-panel";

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
  onSearchSubHDSeasonPacks?: (video: Video, opts?: { query?: string; season?: number }) => Promise<SubHDSeasonPacksResult>;
  onPrepareSubHDSeason?: (options: SubHDSeasonPrepareOptions) => Promise<SubHDSeasonPrepareResult>;
  onInstallSubHDSeason?: (options: SubHDSeasonInstallOptions) => Promise<BatchSubtitleUploadResult>;
  onRefreshVideo?: (video: Video) => Promise<void>;
  onRefreshSeriesVideos?: (seriesPath: string) => Promise<void>;
}

export function TvSubtitleDrawer({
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
}: TvSubtitleDrawerProps) {
  const { t, locale } = useI18n();
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false);
  const [normalizeOpen, setNormalizeOpen] = useState(false);
  const [normalizeScope, setNormalizeScope] = useState<NormalizeDialogScope | null>(null);

  const selectedSeriesTitle = tvSeriesDisplayTitleParts(selectedSeries, locale);
  const selectedSeriesPrimaryTitle = selectedSeriesTitle.title || selectedSeries?.path || "";
  const selectedSeriesFullTitle = selectedSeriesTitle.fullTitle || selectedSeriesPrimaryTitle;
  const selectedSeriesSubtitledCount = selectedSeries ? Math.max(selectedSeries.videoCount - selectedSeries.noSubtitleCount, 0) : 0;
  const selectedSeriesCoverageLabel = selectedSeries
    ? t("tv.subtitleCoverage", { subtitled: selectedSeriesSubtitledCount, total: selectedSeries.videoCount })
    : "";
  const isComplete = Boolean(selectedSeries && selectedSeries.noSubtitleCount === 0 && selectedSeries.videoCount > 0);
  const useSeasonPills = seasonOptions.length > 0 && seasonOptions.length <= 6;

  function openNormalizeSeason() {
    if (!selectedSeries) return;
    const option = seasonOptions.find((item) => item.value === selectedSeason);
    const match = String(selectedSeason || "").match(/(\d{1,2})/);
    const seasonNumber =
      typeof option?.season === "number" && Number.isFinite(option.season)
        ? option.season
        : match
          ? Number(match[1])
          : 0;
    setNormalizeScope({
      kind: "season",
      path: selectedSeries.path,
      key: selectedSeries.key,
      season: seasonNumber
    });
    setNormalizeOpen(true);
  }

  useEffect(() => {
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
  }, [onBack, uploading, batchDeleteOpen, normalizeOpen]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-background">
      {/* Unified Cinema Hero + Season Control Bar */}
      <section className="cinema-hero shrink-0">
        {selectedSeries?.posterUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selectedSeries.posterUrl}
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-20 h-full w-full scale-110 object-cover opacity-20 blur-3xl dark:opacity-35"
            />
          </>
        ) : null}
        <div
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-background/55 via-background/85 to-background"
          aria-hidden
        />

        <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-4 sm:px-6 sm:pt-5">
          {/* Row 1: Back link & external metadata links */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {onBack ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2 h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle/80 hover:text-foreground"
                onClick={onBack}
                disabled={uploading}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t("tv.backToLibrary")}</span>
              </Button>
            ) : (
              <div />
            )}

            {selectedSeries ? (
              <MediaExternalLinks imdbId={selectedSeries.imdbId} tmdbId={selectedSeries.tmdbId} mediaType="tv" />
            ) : null}
          </div>

          {/* Row 2: Series Poster + Identity */}
          {selectedSeries ? (
            <div className="flex items-center gap-4">
              <div className="cinema-poster-frame hidden w-14 shrink-0 overflow-hidden rounded-lg border border-border/70 bg-card sm:block sm:w-16">
                <PosterThumbnail
                  src={selectedSeries.posterUrl}
                  className="aspect-[2/3] w-full rounded-none border-0"
                  imageClassName="h-full w-full"
                  sizes="64px"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1
                    className="min-w-0 break-words text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
                    title={selectedSeriesFullTitle}
                  >
                    {selectedSeriesPrimaryTitle}
                  </h1>
                  {selectedSeries.latestEpisodeYear ? (
                    <span className="rounded-md bg-surface-subtle/90 px-2 py-0.5 font-mono text-xs text-muted-foreground">
                      {selectedSeries.latestEpisodeYear}
                    </span>
                  ) : null}
                  <Badge
                    variant={isComplete ? "outline" : "secondary"}
                    className={cn(
                      "shrink-0 whitespace-nowrap text-xs",
                      isComplete ? "surface-status-success" : selectedSeries.noSubtitleCount > 0 ? "surface-status-warning" : ""
                    )}
                    title={selectedSeriesCoverageLabel}
                  >
                    {selectedSeriesCoverageLabel}
                  </Badge>
                </div>
                {selectedSeriesTitle.secondaryTitle ? (
                  <p className="truncate text-sm text-muted-foreground">{selectedSeriesTitle.secondaryTitle}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Row 3: Unified Season Selector + Mode Switch + Season Actions */}
          {selectedSeries ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
              {/* Left: Season pills (<=6 seasons) or Select (>6 seasons) */}
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {useSeasonPills ? (
                  seasonOptions.map((option) => {
                    const active = option.value === selectedSeason;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={busy || episodesPending || uploading}
                        aria-pressed={active}
                        onClick={() => onSeasonChange(option.value)}
                        className={cn(
                          "surface-transition focus-ring-inset h-8 rounded-lg px-3 text-xs font-medium disabled:opacity-60",
                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-surface-subtle/80 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })
                ) : seasonOptions.length > 0 ? (
                  <Select value={selectedSeason} onValueChange={onSeasonChange} disabled={busy || episodesPending || uploading}>
                    <SelectTrigger size="sm" className="h-8 w-[148px]" aria-label={t("tv.selectSeason")}>
                      <SelectValue placeholder={t("tv.selectSeason")} />
                    </SelectTrigger>
                    <SelectContent>
                      {seasonOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>

              {/* Right: Mode segmented toggle + Season-level actions */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-border/80 bg-surface-subtle/90 p-0.5">
                  <button
                    type="button"
                    onClick={() => onModeChange("manage")}
                    disabled={uploading}
                    className={cn(
                      "surface-transition inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium",
                      drawerMode === "manage"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <ListVideo className="h-3.5 w-3.5" />
                    <span>{t("tv.workspaceSingle")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange("batch")}
                    disabled={uploading}
                    className={cn(
                      "surface-transition inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium",
                      drawerMode === "batch"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{t("tv.workspaceBatch")}</span>
                  </button>
                </div>

                <div className="hidden h-4 w-px bg-border/70 sm:block" aria-hidden />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 px-2.5 text-xs"
                  disabled={busy || episodesPending || uploading || videos.length === 0}
                  onClick={openNormalizeSeason}
                >
                  <CaseSensitive className="h-3.5 w-3.5" />
                  <span>{t("tv.normalizeAction")}</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 px-2.5 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
                  disabled={busy || episodesPending || uploading}
                  onClick={() => setBatchDeleteOpen(true)}
                >
                  <ListX className="h-3.5 w-3.5" />
                  <span>{t("tv.batchDeleteAction")}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Main Content Area */}
      {!selectedSeries ? (
        <div className="flex min-h-0 flex-1 items-center justify-center p-6">
          <EmptyPanel padded={false}>{t("tv.drawerEmptySeries")}</EmptyPanel>
        </div>
      ) : drawerMode === "batch" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
          <TvSeasonBatchUploadWorkspace
            key={`${selectedSeries.path}:${selectedSeason}`}
            className="min-h-0 flex-1"
            busy={busy}
            uploading={uploading}
            uploadingMessage={uploadingMessage}
            onLoadBatchCandidates={onLoadBatchCandidates}
            onUploadBatch={onUploadBatch}
            selectedSeries={selectedSeries}
            selectedSeason={selectedSeason}
            seasonVideos={videos}
            onSearchSubHDSeasonPacks={onSearchSubHDSeasonPacks}
            onPrepareSubHDSeason={onPrepareSubHDSeason}
            onInstallSubHDSeason={onInstallSubHDSeason}
            onComplete={() => onModeChange("manage")}
            autoSearchOnMount
          />
        </div>
      ) : (
        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 overflow-hidden px-4 pb-4 sm:px-6">
          <TvSubtitleManagementPanel
            className="min-h-0 h-full flex-1 overflow-hidden"
            variant="drawer"
            selectedSeries={selectedSeries}
            selectedSeason={selectedSeason}
            seasonOptions={seasonOptions}
            videos={videos}
            selectedVideo={selectedVideo}
            selectedVideoId={selectedVideoId}
            onSelectVideo={onSelectVideo}
            onSeasonChange={onSeasonChange}
            onUpload={onUpload}
            onReplace={onReplace}
            onConvertSubtitle={onConvertSubtitle}
            onOffsetSubtitle={onOffsetSubtitle}
            onRemove={onRemove}
            onPreviewSubtitle={onPreviewSubtitle}
            onSearchSubHD={onSearchSubHD}
            onDownloadSubHD={onDownloadSubHD}
            onRefreshVideo={onRefreshVideo}
            onRefreshSeriesVideos={onRefreshSeriesVideos}
            formatTime={formatTime}
            busy={busy}
            uploading={uploading}
            uploadingMessage={uploadingMessage}
            episodesPending={episodesPending}
            subtitleAction={subtitleAction}
          />
        </div>
      )}

      <NormalizeSubtitlesDialog
        open={normalizeOpen}
        onOpenChange={(open) => {
          setNormalizeOpen(open);
          if (!open) setNormalizeScope(null);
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
        onOpenChange={setBatchDeleteOpen}
        seriesTitle={selectedSeriesPrimaryTitle}
        seriesVideos={seriesVideos}
        seasonOptions={seasonOptions}
        initialSeason={selectedSeason}
        busy={busy}
        uploading={uploading}
        uploadingMessage={uploadingMessage}
        onDeleteBatch={onDeleteBatch}
      />
    </div>
  );
}
