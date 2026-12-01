"use client";

import { forwardRef, useEffect, useState } from "react";
import { ArrowLeft, CaseSensitive, Play, Search, UploadCloud } from "lucide-react";

import { useJellyfinEnabled } from "@/hooks/use-jellyfin-enabled";
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

import type { SubtitleDetailsPanelHandle, SubtitleDetailsPanelProps } from "../types";
import { EmptyPanel } from "../shared/empty-panel";
import { MediaExternalLinks } from "../shared/media-external-links";
import { InlinePending, SpinnerIcon } from "../shared/pending-state";
import { PlaybackStatusMark } from "../shared/playback-status-mark";
import { PosterThumbnail } from "../shared/poster-thumbnail";
import { DeleteSubtitleDialog } from "../subtitle/dialogs/delete-subtitle-dialog";
import { NormalizeSubtitlesDialog, type NormalizeDialogScope } from "../subtitle/dialogs/normalize-subtitles-dialog";
import { EmbeddedSubtitlesSummary } from "../subtitle/embedded-subtitles-summary";
import { SubtitleDetailsDialogs } from "../subtitle/subtitle-details-dialogs";
import { SubtitleTrackCard } from "../subtitle/subtitle-track-card";
import {
  ACCEPTED_SUBTITLE_UPLOAD_TYPES,
  useSubtitleFileWorkflow
} from "../subtitle/use-subtitle-file-workflow";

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

export const MovieSubtitleDrawer = forwardRef<SubtitleDetailsPanelHandle, MovieSubtitleDrawerProps>(function MovieSubtitleDrawer(
  {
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
  },
  ref
) {
  const { t } = useI18n();
  const { enabled: jellyfinEnabled, loaded: jellyfinLoaded } = useJellyfinEnabled();
  const [downloadDialogOpen, setDownloadDialogOpen] = useState(false);
  const [normalizeOpen, setNormalizeOpen] = useState(false);
  const [normalizeScope, setNormalizeScope] = useState<NormalizeDialogScope | null>(null);
  const [playPreviewOpen, setPlayPreviewOpen] = useState(false);
  const canAutoDownload = Boolean(onSearchSubHD && onDownloadSubHD);
  const canPlayPreview = jellyfinLoaded && jellyfinEnabled && Boolean(selectedVideo);
  const canShowEmbedded = jellyfinLoaded && jellyfinEnabled && Boolean(selectedVideo);

  const workflow = useSubtitleFileWorkflow({
    selectedVideo,
    busy,
    onUpload,
    onReplace,
    onConvertSubtitle,
    onOffsetSubtitle,
    onRemove,
    onPreviewSubtitle,
    handleRef: ref,
    confirmReplace: true
  });

  const uploadPending = subtitleAction?.kind === "upload" && subtitleAction.videoId === selectedVideo?.id;
  const downloadPending = subtitleAction?.kind === "download" && subtitleAction.videoId === selectedVideo?.id;
  const selectedMovieTitle = selectedVideo?.title || selectedVideo?.fileName || t("details.movieManagementTitle");
  const uploadDisabled = busy || workflow.zipLoading || !selectedVideo;

  useEffect(() => {
    if (!onBack) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || uploading || downloadDialogOpen || normalizeOpen || playPreviewOpen) return;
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
  }, [onBack, uploading, downloadDialogOpen, normalizeOpen, playPreviewOpen]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-background">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 bg-background/85 px-4 backdrop-blur-md sm:h-16 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {onBack ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1.5 px-2.5 text-muted-foreground hover:text-foreground"
              onClick={onBack}
              disabled={uploading}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t("movie.backToLibrary")}</span>
            </Button>
          ) : null}
          {selectedVideo ? (
            <span className="hidden truncate text-xs text-foreground-subtle sm:inline" title={selectedVideo.path}>
              {selectedVideo.fileName}
            </span>
          ) : null}
        </div>
        {selectedVideo ? (
          <MediaExternalLinks imdbId={selectedVideo.imdbId} tmdbId={selectedVideo.tmdbId} mediaType="movie" />
        ) : null}
      </header>

      <input
        ref={workflow.uploadInputRef}
        type="file"
        accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
        className="hidden"
        onChange={workflow.onUploadFileChange}
      />

      {!selectedVideo ? (
        <div className="flex min-h-0 flex-1 items-center justify-center p-6">
          <EmptyPanel padded={false}>{emptyText}</EmptyPanel>
        </div>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <div className="pb-[max(2rem,env(safe-area-inset-bottom))]">
            {/* Cinema Backdrop Hero */}
            <section className="cinema-hero">
              {selectedVideo.posterUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedVideo.posterUrl}
                    alt=""
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-20 h-full w-full scale-110 object-cover opacity-20 blur-3xl dark:opacity-35"
                  />
                </>
              ) : null}
              <div
                className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-background/55 via-background/80 to-background"
                aria-hidden
              />

              <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:flex-row sm:items-end sm:gap-7 sm:px-6 sm:py-8">
                <div className="cinema-poster-frame w-28 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card sm:w-36">
                  <PosterThumbnail
                    src={selectedVideo.posterUrl}
                    className="aspect-[2/3] w-full rounded-none border-0"
                    imageClassName="h-full w-full"
                    sizes="144px"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedVideo.year ? (
                        <span className="rounded-md bg-surface-subtle/90 px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
                          {selectedVideo.year}
                        </span>
                      ) : null}
                      <PlaybackStatusMark playback={selectedVideo.playback} variant="pill" />
                      {selectedVideo.subtitles.length === 0 ? (
                        <Badge variant="outline" className="surface-status-warning">
                          {t("movie.missingSubtitle")}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          {t("tv.subtitleCount", { count: selectedVideo.subtitles.length })}
                        </Badge>
                      )}
                      {canShowEmbedded ? (
                        <EmbeddedSubtitlesSummary videoId={selectedVideo.id} jellyfinEnabled compact />
                      ) : null}
                    </div>

                    <h1 className="break-words text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                      {selectedMovieTitle}
                    </h1>
                    {selectedVideo.originalTitle && selectedVideo.originalTitle !== selectedMovieTitle ? (
                      <p className="text-sm text-muted-foreground">{selectedVideo.originalTitle}</p>
                    ) : null}
                  </div>

                  {selectedVideo.path ? (
                    <p className="truncate font-mono text-xs text-foreground-subtle" title={selectedVideo.path}>
                      {selectedVideo.path}
                    </p>
                  ) : null}

                  {/* Primary & Secondary Action Bar */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {canAutoDownload ? (
                      <Button
                        type="button"
                        size="sm"
                        className="h-9 gap-2 px-4 shadow-sm"
                        disabled={busy}
                        onClick={() => setDownloadDialogOpen(true)}
                      >
                        {downloadPending ? <SpinnerIcon className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                        <span>{downloadPending ? t("download.downloading") : t("details.searchSubhd")}</span>
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      size="sm"
                      variant={canAutoDownload ? "outline" : "default"}
                      className="h-9 gap-2 px-3.5"
                      disabled={uploadDisabled}
                      onClick={workflow.openUploadPicker}
                    >
                      {uploadPending || workflow.zipLoading ? (
                        <SpinnerIcon className="h-4 w-4" />
                      ) : (
                        <UploadCloud className="h-4 w-4" />
                      )}
                      <span>{uploadPending ? uploadingMessage || t("details.uploading") : t("details.uploadSubtitle")}</span>
                    </Button>

                    {canPlayPreview ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 gap-2 px-3.5"
                        disabled={busy || !selectedVideo}
                        onClick={() => setPlayPreviewOpen(true)}
                      >
                        <Play className="h-4 w-4" />
                        <span>{t("common.playPreview")}</span>
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 gap-2 px-3.5"
                      disabled={busy || !selectedVideo || selectedVideo.subtitles.length === 0}
                      onClick={() => {
                        if (!selectedVideo) return;
                        setNormalizeScope({ kind: "video", videoId: selectedVideo.id });
                        setNormalizeOpen(true);
                      }}
                    >
                      <CaseSensitive className="h-4 w-4" />
                      <span>{t("normalize.action")}</span>
                    </Button>

                    {workflow.zipLoading ? <InlinePending label={t("details.parsingArchive")} /> : null}
                  </div>

                  {workflow.zipPickError ? <p className="text-sm text-destructive-muted">{workflow.zipPickError}</p> : null}
                </div>
              </div>
            </section>

            {/* Subtitle Tracks Body */}
            <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6 sm:px-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                  {t("details.externalSubtitles")}
                  <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                    {selectedVideo.subtitles.length}
                  </span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  {t("info.updated")}: {formatTime(selectedVideo.updatedAt)}
                </span>
              </div>

              {selectedVideo.subtitles.length === 0 ? (
                <EmptyPanel className="min-h-0 px-6 py-10" padded={false}>
                  {t("common.noSubtitles")}
                </EmptyPanel>
              ) : (
                <div className="space-y-3">
                  {selectedVideo.subtitles.map((subtitle) => {
                    const deletePending = subtitleAction?.kind === "delete" && subtitleAction.subtitleId === subtitle.id;
                    return (
                      <SubtitleTrackCard
                        key={subtitle.id}
                        subtitle={subtitle}
                        busy={busy}
                        subtitleAction={subtitleAction}
                        formatTime={formatTime}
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
                        deleteDialog={
                          <DeleteSubtitleDialog
                            open={workflow.deleteDialogSubtitleId === subtitle.id}
                            onOpenChange={(open) => {
                              if (!open) {
                                workflow.setDeleteDialogSubtitleId((current) => (current === subtitle.id ? null : current));
                                return;
                              }
                              workflow.setDeleteDialogSubtitleId(subtitle.id);
                            }}
                            subtitle={subtitle}
                            deletePending={deletePending}
                            onConfirm={() => {
                              void workflow.confirmDeleteSubtitle(subtitle);
                            }}
                          />
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      )}

      <SubtitleDetailsDialogs
        workflow={workflow}
        selectedVideo={selectedVideo}
        busy={busy}
        uploading={uploading}
        subtitleAction={subtitleAction}
        uploadPending={uploadPending}
        downloadPending={downloadPending}
        canPlayPreview={canPlayPreview}
        canAutoDownload={canAutoDownload}
        playPreviewOpen={playPreviewOpen}
        setPlayPreviewOpen={setPlayPreviewOpen}
        downloadDialogOpen={downloadDialogOpen}
        setDownloadDialogOpen={setDownloadDialogOpen}
        showUploadButton
        onPreviewSubtitle={onPreviewSubtitle}
        onSearchSubHD={onSearchSubHD}
        onDownloadSubHD={onDownloadSubHD}
      />

      <NormalizeSubtitlesDialog
        open={normalizeOpen}
        onOpenChange={(open) => {
          setNormalizeOpen(open);
          if (!open) setNormalizeScope(null);
        }}
        scope={normalizeScope}
        onApplied={async () => {
          if (selectedVideo && onRefreshVideo) {
            await onRefreshVideo(selectedVideo);
          }
        }}
      />
    </div>
  );
});
