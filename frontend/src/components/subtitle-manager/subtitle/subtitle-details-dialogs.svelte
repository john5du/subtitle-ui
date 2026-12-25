<script lang="ts">
  import { emitToast } from "@/lib/toast";
  import type {
    PendingSubtitleAction,
    SubHDDownloadOptions,
    SubHDSearchPage,
    Subtitle,
    Video
  } from "@/lib/types";
  import { useI18n } from "@/lib/i18n";

  import ArchiveEntryPickerDialog from "./dialogs/archive-entry-picker-dialog.svelte";
  import ConvertSubtitleDialog from "./dialogs/convert-subtitle-dialog.svelte";
  import ReplaceSubtitleDialog from "./dialogs/replace-subtitle-dialog.svelte";
  import SubHDDownloadDialog from "./dialogs/subhd-download-dialog.svelte";
  import SubtitlePreviewDialog from "./dialogs/subtitle-preview-dialog.svelte";
  import TimingOffsetDialog from "./dialogs/timing-offset-dialog.svelte";
  import UploadSubtitleDialog from "./dialogs/upload-subtitle-dialog.svelte";
  import VideoSubtitlePreviewDialog from "./dialogs/video-subtitle-preview-dialog.svelte";
  import { isSRTFileName } from "./file-guards";
  import type { useSubtitleFileWorkflow } from "./use-subtitle-file-workflow.svelte.ts";

  type Workflow = ReturnType<typeof useSubtitleFileWorkflow>;

  interface SubtitleDetailsDialogsProps {
    workflow: Workflow;
    selectedVideo: Video | null;
    busy: boolean;
    uploading: boolean;
    subtitleAction: PendingSubtitleAction | null;
    uploadPending: boolean;
    downloadPending: boolean;
    canPlayPreview: boolean;
    canAutoDownload: boolean;
    playPreviewOpen: boolean;
    setPlayPreviewOpen: (open: boolean) => void;
    downloadDialogOpen: boolean;
    setDownloadDialogOpen: (open: boolean) => void;
    showUploadButton: boolean;
    searchKeyword?: string;
    onPreviewSubtitle: (video: Video, subtitle: Subtitle) => Promise<ArrayBuffer>;
    onSearchSubHD?: (
      video: Video,
      opts?: { query?: string; page?: number; providerId?: string; signal?: AbortSignal }
    ) => Promise<SubHDSearchPage>;
    onDownloadSubHD?: (video: Video, sid: string, options?: SubHDDownloadOptions) => Promise<boolean>;
  }

  let {
    workflow,
    selectedVideo,
    busy,
    uploading,
    subtitleAction,
    uploadPending,
    downloadPending,
    canPlayPreview,
    canAutoDownload,
    playPreviewOpen,
    setPlayPreviewOpen,
    downloadDialogOpen,
    setDownloadDialogOpen,
    showUploadButton,
    searchKeyword,
    onPreviewSubtitle,
    onSearchSubHD,
    onDownloadSubHD
  }: SubtitleDetailsDialogsProps = $props();

  const i18n = useI18n();
  const replacePending = $derived(
    Boolean(
      subtitleAction?.kind === "replace" &&
        workflow.pendingReplace &&
        subtitleAction.subtitleId === workflow.pendingReplace.subtitle.id
    )
  );
  const convertPending = $derived(
    Boolean(
      subtitleAction?.kind === "convert" &&
        workflow.pendingConvertSubtitle &&
        subtitleAction.subtitleId === workflow.pendingConvertSubtitle.id
    )
  );
  const offsetPending = $derived(
    Boolean(
      subtitleAction?.kind === "offset" &&
        workflow.pendingOffsetSubtitle &&
        subtitleAction.subtitleId === workflow.pendingOffsetSubtitle.id
    )
  );
</script>

<ReplaceSubtitleDialog
  open={workflow.pendingReplace !== null}
  onOpenChange={(open) => {
    if (!open) {
      if (replacePending || uploading) {
        emitToast({
          level: "info",
          message: i18n.t("toast.uploadInProgressTitle")
        });
        return;
      }
      workflow.setPendingReplace(null);
    }
  }}
  subtitle={workflow.pendingReplace?.subtitle ?? null}
  newFileName={workflow.pendingReplace?.file.name ?? ""}
  {replacePending}
  onConfirm={() => {
    void workflow.confirmReplaceSubtitle();
  }}
/>

<UploadSubtitleDialog
  open={workflow.uploadDialogOpen}
  onOpenChange={(open) => {
    if (!open && (uploading || uploadPending)) {
      emitToast({
        level: "info",
        message: i18n.t("toast.uploadInProgressTitle")
      });
      return;
    }
    if (!open) {
      workflow.resetUploadState();
      return;
    }
    workflow.setUploadDialogOpen(open);
  }}
  pendingUploadFile={workflow.pendingUploadFile}
  uploadLabel={workflow.uploadLabel}
  onUploadLabelChange={workflow.setUploadLabel}
  canConvertToAss={Boolean(workflow.pendingUploadFile && isSRTFileName(workflow.pendingUploadFile.name))}
  convertToAss={workflow.uploadConvertToAss}
  onConvertToAssChange={workflow.setUploadConvertToAss}
  sourceEncoding={workflow.uploadSourceEncoding}
  onSourceEncodingChange={workflow.setUploadSourceEncoding}
  onConfirm={() => void workflow.confirmUpload()}
  busy={busy || !selectedVideo}
  uploadPending={uploadPending}
/>

<ConvertSubtitleDialog
  open={workflow.pendingConvertSubtitle !== null}
  onOpenChange={(open) => {
    if (!open) {
      if (convertPending) {
        return;
      }
      workflow.setPendingConvertSubtitle(null);
      workflow.setConvertSourceEncoding("auto");
    }
  }}
  subtitle={workflow.pendingConvertSubtitle}
  sourceEncoding={workflow.convertSourceEncoding}
  onSourceEncodingChange={workflow.setConvertSourceEncoding}
  {convertPending}
  onConfirm={() => void workflow.confirmConvertSubtitle()}
/>

<TimingOffsetDialog
  open={workflow.pendingOffsetSubtitle !== null}
  onOpenChange={(open) => {
    if (!open) {
      if (offsetPending) {
        return;
      }
      workflow.setPendingOffsetSubtitle(null);
      workflow.setOffsetSeconds("");
      return;
    }
    workflow.setPendingOffsetSubtitle(workflow.pendingOffsetSubtitle);
  }}
  subtitle={workflow.pendingOffsetSubtitle}
  offsetSeconds={workflow.offsetSeconds}
  onOffsetSecondsChange={workflow.setOffsetSeconds}
  {offsetPending}
  onConfirm={(offsetMs) => {
    void workflow.confirmOffsetSubtitle(offsetMs);
  }}
/>

<ArchiveEntryPickerDialog
  open={workflow.zipPickDialogOpen}
  onOpenChange={(open) => {
    if (!open && (uploading || workflow.zipLoading)) {
      emitToast({
        level: "info",
        message: i18n.t("toast.uploadInProgressTitle")
      });
      return;
    }
    if (!open) {
      workflow.resetZipPickState();
      return;
    }
    workflow.setZipPickDialogOpen(true);
  }}
  mode={workflow.zipPickMode}
  zipPickFileName={workflow.zipPickFileName}
  zipPickEntries={workflow.zipPickEntries}
  zipUploadLabel={workflow.zipUploadLabel}
  onZipUploadLabelChange={workflow.setZipUploadLabel}
  selectedZipEntryId={workflow.selectedZipEntryId}
  onSelectZipEntryId={(value) => {
    workflow.setSelectedZipEntryId(value);
    workflow.setZipPickError("");
  }}
  onPreviewEntry={workflow.openArchiveSubtitlePreview}
  onConfirm={() => void workflow.confirmZipEntrySelection()}
  busy={busy}
  uploading={uploading}
  zipLoading={workflow.zipLoading}
/>

<SubtitlePreviewDialog
  open={workflow.previewDialogOpen}
  onOpenChange={workflow.setPreviewDialogOpen}
  previewTitle={workflow.previewTitle}
  previewStatus={workflow.previewStatus}
  previewError={workflow.previewError}
  previewContent={workflow.previewContent}
  previewEncoding={workflow.previewEncoding}
  previewTruncated={workflow.previewTruncated}
/>

{#if canPlayPreview}
  <VideoSubtitlePreviewDialog
    open={playPreviewOpen}
    onOpenChange={setPlayPreviewOpen}
    video={selectedVideo}
    onLoadSubtitleContent={onPreviewSubtitle}
  />
{/if}

{#if canAutoDownload && onSearchSubHD && onDownloadSubHD}
  <SubHDDownloadDialog
    open={downloadDialogOpen}
    onOpenChange={setDownloadDialogOpen}
    video={selectedVideo}
    busy={busy || workflow.zipLoading}
    downloading={downloadPending}
    onSearch={onSearchSubHD}
    onDownload={onDownloadSubHD}
    {searchKeyword}
    onUploadLocal={showUploadButton ? workflow.openUploadPicker : undefined}
    uploadLocalPending={uploadPending || workflow.zipLoading}
  />
{/if}
