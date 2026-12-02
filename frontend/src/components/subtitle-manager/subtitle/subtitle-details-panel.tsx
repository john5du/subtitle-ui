"use client";

import { forwardRef, useMemo, useState } from "react";
import { AlertTriangle, ExternalLink, Play, Search, UploadCloud } from "lucide-react";

import { useJellyfinEnabled } from "@/hooks/use-jellyfin-enabled";
import { useI18n } from "@/lib/i18n";
import { buildSubtitleSearchLinks, buildSubtitleSearchLinksByKeyword } from "@/lib/subtitle-search";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

import type { SubtitleDetailsPanelHandle, SubtitleDetailsPanelProps } from "../types";
import { EmptyPanel } from "../shared/empty-panel";
import { InlinePending, SpinnerIcon } from "../shared/pending-state";
import { DeleteSubtitleDialog } from "./dialogs/delete-subtitle-dialog";
import { EmbeddedSubtitlesSummary } from "./embedded-subtitles-summary";
import { SubtitleDetailsDialogs } from "./subtitle-details-dialogs";
import { SubtitleTrackCard } from "./subtitle-track-card";
import { ACCEPTED_SUBTITLE_UPLOAD_TYPES, useSubtitleFileWorkflow } from "./use-subtitle-file-workflow";

export const SubtitleDetailsPanel = forwardRef<SubtitleDetailsPanelHandle, SubtitleDetailsPanelProps>(function SubtitleDetailsPanel(
  {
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
  }: SubtitleDetailsPanelProps,
  ref
) {
  const { t } = useI18n();
  const { enabled: jellyfinEnabled, loaded: jellyfinLoaded } = useJellyfinEnabled();
  const [flashSubtitleList, setFlashSubtitleList] = useState(false);
  const [downloadDialogOpen, setDownloadDialogOpen] = useState(false);
  const [playPreviewOpen, setPlayPreviewOpen] = useState(false);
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

  return (
    <div className="flex h-full w-full min-h-0 flex-col bg-background">
      <div className="flex min-h-0 flex-1 flex-col">
        {!selectedVideo ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyPanel padded={false}>{emptyText}</EmptyPanel>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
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
              <div className="shrink-0 bg-background pt-1 pb-3">
                <div className="flex w-full flex-col gap-3">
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

            <div className={cn("min-h-0 flex-1 overflow-hidden", flashSubtitleList && "animate-highlight-flash")}>
              <ScrollArea className="h-full">
                <div className="space-y-3 pt-1 pr-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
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
