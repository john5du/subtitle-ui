"use client";

import { forwardRef, useEffect, useMemo, useState } from "react";
import { ArrowLeft, AlertTriangle, ExternalLink, Play, Search, UploadCloud } from "lucide-react";

import { useJellyfinEnabled } from "@/hooks/use-jellyfin-enabled";
import { useI18n } from "@/lib/i18n";
import { buildSubtitleSearchLinks, buildSubtitleSearchLinksByKeyword } from "@/lib/subtitle-search";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

import type { SubtitleDetailsPanelHandle, SubtitleDetailsPanelProps } from "../types";
import { EmptyPanel } from "../shared/empty-panel";
import { InfoItem } from "../shared/info-item";
import { InlinePending, SpinnerIcon } from "../shared/pending-state";
import { DeleteSubtitleDialog } from "./dialogs/delete-subtitle-dialog";
import { EmbeddedSubtitlesSummary } from "./embedded-subtitles-summary";
import { SubtitleDetailsDialogs } from "./subtitle-details-dialogs";
import { SubtitleTrackCard } from "./subtitle-track-card";
import { ACCEPTED_SUBTITLE_UPLOAD_TYPES, useSubtitleFileWorkflow } from "./use-subtitle-file-workflow";

export const SubtitleDetailsPanel = forwardRef<SubtitleDetailsPanelHandle, SubtitleDetailsPanelProps>(function SubtitleDetailsPanel(
  {
    panelTitle,
    selectedVideo,
    emptyText,
    showBack,
    onBack,
    infoRows,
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
    showMediaType = true,
    showMetadata = true,
    showUploadButton = true,
    compactMeta = false,
    metaCollapsedByDefault = false,
    showMetaSection = true,
    showPanelTitle = true,
    embedded = false
  }: SubtitleDetailsPanelProps,
  ref
) {
  const { t } = useI18n();
  const { enabled: jellyfinEnabled, loaded: jellyfinLoaded } = useJellyfinEnabled();
  const [flashSubtitleList, setFlashSubtitleList] = useState(false);
  const [metaExpanded, setMetaExpanded] = useState(!metaCollapsedByDefault);
  const [downloadDialogOpen, setDownloadDialogOpen] = useState(false);
  const [playPreviewOpen, setPlayPreviewOpen] = useState(false);
  const showHeader = showPanelTitle || showBack || (Boolean(selectedVideo) && !embedded);
  const canAutoDownload = Boolean(onSearchSubHD && onDownloadSubHD);
  const canPlayPreview = jellyfinLoaded && jellyfinEnabled && Boolean(selectedVideo);
  const canShowEmbedded = jellyfinLoaded && jellyfinEnabled && Boolean(selectedVideo);

  function triggerSubtitleListFlash() {
    setFlashSubtitleList(false);
    window.requestAnimationFrame(() => {
      setFlashSubtitleList(true);
      window.setTimeout(() => setFlashSubtitleList(false), 900);
    });
  }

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
    confirmReplace: true,
    onMutationSuccess: triggerSubtitleListFlash
  });

  const searchLinks = useMemo(() => {
    if (searchKeyword && searchKeyword.trim()) {
      return buildSubtitleSearchLinksByKeyword(searchKeyword);
    }
    if (!selectedVideo) {
      return null;
    }
    return buildSubtitleSearchLinks(selectedVideo);
  }, [searchKeyword, selectedVideo]);

  const uploadPending = subtitleAction?.kind === "upload" && subtitleAction.videoId === selectedVideo?.id;
  const downloadPending = subtitleAction?.kind === "download" && subtitleAction.videoId === selectedVideo?.id;
  const searchActionItems =
    showSearchLinks && !canAutoDownload && searchLinks
      ? [
          { label: t("download.openSubHDSearch"), href: searchLinks.subhd },
          { label: t("download.openZimuku"), href: searchLinks.zimuku }
        ]
      : [];
  const hasActionToolbar =
    Boolean(selectedVideo) ||
    showUploadButton ||
    canAutoDownload ||
    searchActionItems.length > 0 ||
    workflow.zipLoading ||
    Boolean(workflow.zipPickError);
  const detailsInfoGrid = selectedVideo ? (
    <div className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border text-sm">
      <InfoItem label={t("info.title")} value={selectedVideo.title || "-"} />
      <InfoItem label={t("info.year")} value={selectedVideo.year || "-"} />
      {showMediaType && <InfoItem label={t("info.mediaType")} value={selectedVideo.mediaType === "movie" ? t("info.movie") : t("info.tv")} />}
      {showMetadata && <InfoItem label={t("info.metadata")} value={selectedVideo.metadataSource || "-"} />}
      {infoRows.map((item) => (
        <InfoItem key={item.label} label={item.label} value={item.value || "-"} />
      ))}
      <InfoItem label={t("info.path")} value={selectedVideo.path || "-"} />
      <InfoItem label={t("info.updated")} value={formatTime(selectedVideo.updatedAt)} />
    </div>
  ) : null;

  useEffect(() => {
    setMetaExpanded(!metaCollapsedByDefault);
  }, [metaCollapsedByDefault, selectedVideo?.id]);

  const rootClassName = cn(
    "flex h-full w-full min-h-0 flex-col",
    embedded ? "bg-background" : "animate-fade-in-up rounded-lg bg-card text-card-foreground"
  );
  const contentClassName = cn("flex min-h-0 flex-1 flex-col", embedded ? "gap-0" : "gap-4 p-4 pt-0");

  return (
    <div className={rootClassName}>
      {showHeader ? (
        <div className={cn("shrink-0", embedded ? "border-b border-border/70 px-5 py-3.5" : "flex flex-col space-y-1.5 p-4")}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              {showPanelTitle && panelTitle ? (
                embedded ? <h3 className="text-lg font-semibold leading-[26px]">{panelTitle}</h3> : <CardTitle>{panelTitle}</CardTitle>
              ) : null}
              {selectedVideo && !embedded ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {t("tv.subtitleCount", { count: selectedVideo.subtitles.length })}
                  </Badge>
                  {canShowEmbedded && !compactMeta ? (
                    <EmbeddedSubtitlesSummary videoId={selectedVideo.id} jellyfinEnabled compact />
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    {t("info.updated")}: {formatTime(selectedVideo.updatedAt)}
                  </span>
                </div>
              ) : null}
            </div>
            {showBack && (
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={onBack} disabled={busy}>
                <ArrowLeft className="h-4 w-4" />
                {t("details.backToList")}
              </Button>
            )}
          </div>
        </div>
      ) : null}

      <div className={contentClassName}>
        {!selectedVideo ? (
          <div className={cn("flex flex-1 items-center justify-center p-6", !embedded && "px-4")}>
            <EmptyPanel padded={false}>{emptyText}</EmptyPanel>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {showMetaSection ? (
              <div className={cn(embedded ? "border-b border-border/70 px-5 py-3" : "mb-4")}>
                {compactMeta ? (
                  <div className="surface-subtle space-y-3 rounded-[var(--radius)] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="max-w-full truncate text-sm font-semibold sm:max-w-[60%]">{selectedVideo.title || selectedVideo.fileName || "-"}</p>
                      <Badge variant="secondary">
                        {t("tv.subtitleCount", { count: selectedVideo.subtitles.length })}
                      </Badge>
                      {canShowEmbedded ? (
                        <EmbeddedSubtitlesSummary videoId={selectedVideo.id} jellyfinEnabled compact />
                      ) : null}
                    </div>
                    <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setMetaExpanded((prev) => !prev)}>
                      {metaExpanded ? t("details.lessInfo") : t("details.moreInfo")}
                    </Button>
                    {metaExpanded && detailsInfoGrid}
                  </div>
                ) : (
                  detailsInfoGrid
                )}
              </div>
            ) : null}

            <input
              ref={workflow.uploadInputRef}
              type="file"
              accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
              className="hidden"
              tabIndex={-1}
              aria-hidden
              onChange={workflow.onUploadFileChange}
            />

            {hasActionToolbar && (
              <div
                className={cn(
                  "shrink-0",
                  embedded ? "bg-background px-5 pt-4 pb-2 sm:px-6" : "mb-4 flex flex-col gap-3 surface-subtle p-3"
                )}
              >
                <div className={cn(embedded && "mx-auto flex w-full max-w-4xl flex-col gap-3")}>
                  {embedded ? (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-semibold text-foreground" title={selectedVideo.title || selectedVideo.fileName}>
                            {selectedVideo.title || selectedVideo.fileName}
                          </h3>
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
                        <p className="mt-1 truncate font-mono text-xs text-foreground-subtle" title={selectedVideo.fileName}>
                          {selectedVideo.fileName}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2">
                  {canAutoDownload ? (
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 gap-1.5 px-3 text-xs"
                      disabled={busy || workflow.zipLoading || !selectedVideo}
                      onClick={() => setDownloadDialogOpen(true)}
                    >
                      {downloadPending ? <SpinnerIcon className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
                      <span>{downloadPending ? t("download.downloading") : t("details.searchSubhd")}</span>
                    </Button>
                  ) : null}
                  {showUploadButton ? (
                    <Button
                      type="button"
                      size="sm"
                      variant={canAutoDownload ? "outline" : "default"}
                      className="h-8 gap-1.5 px-3 text-xs"
                      disabled={busy || workflow.zipLoading}
                      onClick={workflow.openUploadPicker}
                    >
                      {uploadPending || workflow.zipLoading ? (
                        <SpinnerIcon className="h-3.5 w-3.5" />
                      ) : (
                        <UploadCloud className="h-3.5 w-3.5" />
                      )}
                      <span>{uploadPending ? uploadingMessage || t("details.uploading") : t("details.uploadSubtitle")}</span>
                    </Button>
                  ) : null}
                  {canPlayPreview ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5 px-3 text-xs"
                      disabled={busy || !selectedVideo}
                      onClick={() => setPlayPreviewOpen(true)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{t("common.playPreview")}</span>
                    </Button>
                  ) : null}
                  {workflow.zipLoading && <InlinePending label={t("details.parsingArchive")} />}
                  {searchActionItems.length > 0 && (
                    <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
                      {searchActionItems.map((item) => (
                        <Button
                          key={item.label}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 px-2.5 text-xs"
                          asChild
                        >
                          <a href={item.href} target="_blank" rel="noreferrer">
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>{item.label}</span>
                          </a>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
                  {workflow.zipPickError && (
                    <div className="surface-status-destructive flex items-start gap-2 rounded-lg border p-2.5 text-sm">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <span className="min-w-0 break-words">{workflow.zipPickError}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className={cn("min-h-0 flex-1 overflow-hidden", !embedded && "surface-subtle", flashSubtitleList && "animate-highlight-flash")}>
              <ScrollArea className="h-full">
                <div className={cn("space-y-3 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6", embedded && "mx-auto w-full max-w-4xl")}>
                  {selectedVideo.subtitles.length === 0 ? (
                    <EmptyPanel className="min-h-0 px-6 py-10" padded={false}>
                      {t("common.noSubtitles")}
                    </EmptyPanel>
                  ) : (
                    selectedVideo.subtitles.map((subtitle) => {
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
                    })
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
        )}
      </div>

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
        showUploadButton={showUploadButton}
        searchKeyword={searchKeyword}
        onPreviewSubtitle={onPreviewSubtitle}
        onSearchSubHD={onSearchSubHD}
        onDownloadSubHD={onDownloadSubHD}
      />
    </div>
  );
});

SubtitleDetailsPanel.displayName = "SubtitleDetailsPanel";
