<script lang="ts">
  import { emitToast } from "@/lib/toast";
  import { useI18n } from "@/lib/i18n";

  import ArchiveEntryPickerDialog from "./dialogs/archive-entry-picker-dialog.svelte";
  import ConvertSubtitleDialog from "./dialogs/convert-subtitle-dialog.svelte";
  import ReplaceSubtitleDialog from "./dialogs/replace-subtitle-dialog.svelte";
  import SubHDDownloadDialog from "./dialogs/subhd-download-dialog.svelte";
  import SubtitlePreviewDialog from "./dialogs/subtitle-preview-dialog.svelte";
  import TimingOffsetDialog from "./dialogs/timing-offset-dialog.svelte";
  import UploadSubtitleDialog from "./dialogs/upload-subtitle-dialog.svelte";
  import VideoSubtitlePreviewDialog from "./dialogs/video-subtitle-preview-dialog.svelte";
  import { ACCEPTED_SUBTITLE_UPLOAD_TYPES, isSRTFileName } from "./file-guards";
  import type { SubtitleWorkspaceProps } from "../types";
  import type { SubtitleFileWorkflow } from "./use-subtitle-file-workflow.svelte.ts";

  let { workflow, workspace, searchKeyword }: {
    workflow: SubtitleFileWorkflow;
    workspace: SubtitleWorkspaceProps;
    searchKeyword?: string;
  } = $props();
  const { selectedVideo, busy, uploading, subtitleAction, onSearchSubHD, onDownloadSubHD } = $derived(workspace);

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

<input
  bind:this={workflow.uploadInputRef.current}
  type="file"
  accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
  class="hidden"
  tabindex={-1}
  aria-hidden="true"
  onchange={workflow.onUploadFileChange}
/>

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
      workflow.cancelReplace();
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
    if (!open && (uploading || workflow.uploadPending)) {
      emitToast({
        level: "info",
        message: i18n.t("toast.uploadInProgressTitle")
      });
      return;
    }
    if (!open) workflow.resetUploadState();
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
  uploadPending={workflow.uploadPending}
/>

<ConvertSubtitleDialog
  open={workflow.pendingConvertSubtitle !== null}
  onOpenChange={(open) => {
    if (!open && !convertPending) workflow.setPendingConvertSubtitle(null);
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
    if (!open && !offsetPending) workflow.setPendingOffsetSubtitle(null);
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
    if (!open) workflow.resetZipPickState();
  }}
  mode={workflow.zipPickMode}
  zipPickFileName={workflow.zipPickFileName}
  zipPickEntries={workflow.zipPickEntries}
  zipUploadLabel={workflow.zipUploadLabel}
  onZipUploadLabelChange={workflow.setZipUploadLabel}
  selectedZipEntryId={workflow.selectedZipEntryId}
  onSelectZipEntryId={workflow.setSelectedZipEntryId}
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

{#if workflow.canPlayPreview}
  <VideoSubtitlePreviewDialog
    open={workflow.actionDialog === "preview"}
    onOpenChange={(open) => workflow.setActionDialog("preview", open)}
    video={selectedVideo}
  />
{/if}

<SubHDDownloadDialog
  open={workflow.actionDialog === "download"}
  onOpenChange={(open) => workflow.setActionDialog("download", open)}
  video={selectedVideo}
  busy={busy || workflow.zipLoading}
  downloading={workflow.downloadPending}
  onSearch={onSearchSubHD}
  onDownload={onDownloadSubHD}
  {searchKeyword}
  onUploadLocal={workflow.openUploadPicker}
  uploadLocalPending={workflow.uploadPending || workflow.zipLoading}
/>
