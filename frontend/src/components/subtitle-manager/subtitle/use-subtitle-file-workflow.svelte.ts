import { useI18n } from "@/lib/i18n";
import { emitToast } from "@/lib/toast";
import type {
  Subtitle,
  SubtitleReplaceOptions,
  SubtitleSourceEncoding,
  SubtitleUploadOptions,
  Video
} from "@/lib/types";
import { inferUploadLanguageLabel } from "@/lib/subtitle-language";
import {
  extractArchiveSubtitleEntry,
  isArchiveFileName,
  isSubtitleFileName,
  listArchiveSubtitleEntries,
  type ZipSubtitleEntry
} from "@/lib/subtitle-zip";

import { isSRTFileName } from "./file-guards.ts";
import { decodeSubtitlePreviewContent } from "./preview-utils.ts";

export {
  ACCEPTED_SUBTITLE_UPLOAD_TYPES,
  formatSubtitleSize,
  isSRTFileName,
  isSRTSubtitle,
  isTimingOffsetSupported
} from "./file-guards.ts";

export type PreviewStatus = "idle" | "loading" | "success" | "error" | "empty";

export interface UseSubtitleFileWorkflowParams {
  selectedVideo: Video | null;
  busy: boolean;
  onUpload: (video: Video, file: File, label: string, options?: SubtitleUploadOptions) => Promise<boolean>;
  onReplace: (video: Video, subtitle: Subtitle, file: File, options?: SubtitleReplaceOptions) => Promise<boolean>;
  onConvertSubtitle: (video: Video, subtitle: Subtitle, sourceEncoding?: SubtitleSourceEncoding) => Promise<boolean>;
  onOffsetSubtitle: (video: Video, subtitle: Subtitle, offsetMs: number) => Promise<boolean>;
  onRemove: (video: Video, subtitle: Subtitle) => Promise<boolean>;
  onPreviewSubtitle: (video: Video, subtitle: Subtitle) => Promise<ArrayBuffer>;
  confirmReplace?: boolean;
  onMutationSuccess?: () => void;
}

type SetStateAction<T> = T | ((prev: T) => T);

function resolveNext<T>(value: SetStateAction<T>, previous: T): T {
  return typeof value === "function" ? (value as (prev: T) => T)(previous) : value;
}

export function useSubtitleFileWorkflow(params: UseSubtitleFileWorkflowParams) {
  const i18n = useI18n();
  const uploadInputRef: { current: HTMLInputElement | null } = { current: null };
  const replaceInputRef: { current: Record<string, HTMLInputElement | null> } = { current: {} };

  let uploadDialogOpen = $state(false);
  let pendingUploadFile = $state<File | null>(null);
  let uploadLabel = $state("zh&en");
  let uploadConvertToAss = $state(false);
  let uploadSourceEncoding = $state<SubtitleSourceEncoding>("auto");
  let zipPickDialogOpen = $state(false);
  let zipPickMode = $state<"upload" | "replace">("upload");
  let zipPickFileName = $state("");
  let zipPickFile = $state<File | null>(null);
  let zipPickEntries = $state<ZipSubtitleEntry[]>([]);
  let zipPickTargetSubtitle = $state<Subtitle | null>(null);
  let zipUploadLabel = $state("zh&en");
  let selectedZipEntryId = $state("");
  let zipPickError = $state("");
  let zipLoading = $state(false);
  let deleteDialogSubtitleId = $state<string | null>(null);
  let pendingConvertSubtitle = $state<Subtitle | null>(null);
  let convertSourceEncoding = $state<SubtitleSourceEncoding>("auto");
  let pendingOffsetSubtitle = $state<Subtitle | null>(null);
  let offsetSeconds = $state("");
  let pendingReplace = $state<{ subtitle: Subtitle; file: File } | null>(null);
  let previewDialogOpen = $state(false);
  let previewTitle = $state("");
  let previewStatus = $state<PreviewStatus>("idle");
  let previewError = $state("");
  let previewContent = $state("");
  let previewEncoding = $state("");
  let previewTruncated = $state(false);
  let videoSessionGeneration = 0;
  let previewGeneration = 0;
  let zipGeneration = 0;

  $effect(() => {
    return () => {
      videoSessionGeneration += 1;
      previewGeneration += 1;
      zipGeneration += 1;
    };
  });

  function setUploadInputNode(node: HTMLInputElement | null) {
    uploadInputRef.current = node;
  }

  function setReplaceInputNode(subtitleId: string, node: HTMLInputElement | null) {
    replaceInputRef.current[subtitleId] = node;
  }

  function resetZipPickState() {
    zipGeneration += 1;
    zipPickDialogOpen = false;
    zipPickMode = "upload";
    zipPickFileName = "";
    zipPickFile = null;
    zipPickEntries = [];
    zipPickTargetSubtitle = null;
    zipUploadLabel = "zh&en";
    selectedZipEntryId = "";
    zipPickError = "";
    zipLoading = false;
  }

  function resetUploadState() {
    uploadDialogOpen = false;
    pendingUploadFile = null;
    uploadLabel = "zh&en";
    uploadConvertToAss = false;
    uploadSourceEncoding = "auto";
  }

  function resetPreviewState() {
    previewGeneration += 1;
    previewDialogOpen = false;
    previewTitle = "";
    previewStatus = "idle";
    previewError = "";
    previewContent = "";
    previewEncoding = "";
    previewTruncated = false;
  }

  let previousVideoId = params.selectedVideo?.id;
  $effect.pre(() => {
    const currentVideoId = params.selectedVideo?.id;
    if (previousVideoId !== currentVideoId) {
      previousVideoId = currentVideoId;
      videoSessionGeneration += 1;
      resetUploadState();
      resetZipPickState();
      resetPreviewState();
      deleteDialogSubtitleId = null;
      pendingConvertSubtitle = null;
      convertSourceEncoding = "auto";
      pendingOffsetSubtitle = null;
      offsetSeconds = "";
      pendingReplace = null;
    }
  });

  function openUploadPicker() {
    if (params.busy || zipLoading) {
      return;
    }
    uploadInputRef.current?.click();
  }

  function openPreviewFromBuffer(name: string, buffer: ArrayBuffer) {
    previewDialogOpen = true;
    previewTitle = name || "-";

    try {
      const decoded = decodeSubtitlePreviewContent(buffer);
      if (!decoded.text.trim()) {
        previewStatus = "empty";
        previewError = "";
        previewContent = "";
        previewEncoding = decoded.encoding;
        previewTruncated = false;
        return;
      }

      previewStatus = "success";
      previewError = "";
      previewContent = decoded.text;
      previewEncoding = decoded.encoding;
      previewTruncated = decoded.truncated;
    } catch (error) {
      const errText = error instanceof Error ? error.message : String(error);
      previewStatus = "error";
      previewError = errText;
      previewContent = "";
      previewEncoding = "";
      previewTruncated = false;
    }
  }

  async function openStoredSubtitlePreview(subtitle: Subtitle) {
    const selectedVideo = params.selectedVideo;
    if (!selectedVideo) {
      return;
    }

    const generation = ++previewGeneration;
    const sessionGen = videoSessionGeneration;
    previewDialogOpen = true;
    previewTitle = subtitle.fileName || "-";
    previewStatus = "loading";
    previewError = "";
    previewContent = "";
    previewEncoding = "";
    previewTruncated = false;

    try {
      const data = await params.onPreviewSubtitle(selectedVideo, subtitle);
      if (generation !== previewGeneration || sessionGen !== videoSessionGeneration || !previewDialogOpen) {
        return;
      }
      openPreviewFromBuffer(subtitle.fileName, data);
    } catch (error) {
      if (generation !== previewGeneration || sessionGen !== videoSessionGeneration || !previewDialogOpen) {
        return;
      }
      const errText = error instanceof Error ? error.message : String(error);
      previewStatus = "error";
      previewError = errText;
    }
  }

  async function openArchiveSubtitlePreview(entry: ZipSubtitleEntry) {
    const source = entry.sourceFile || zipPickFile;
    const entryPath = entry.archiveEntry || entry.path;
    const generation = ++previewGeneration;
    const sessionGen = videoSessionGeneration;
    if (!source || !entryPath) {
      previewDialogOpen = true;
      previewTitle = entry.fileName || entry.path || "-";
      previewStatus = "error";
      previewError = i18n.t("details.parseArchiveFailed", { error: i18n.t("details.missingArchiveEntry") });
      return;
    }
    previewDialogOpen = true;
    previewTitle = entry.fileName || entry.path || "-";
    previewStatus = "loading";
    previewError = "";
    try {
      const buffer = await extractArchiveSubtitleEntry(source, entryPath);
      if (generation !== previewGeneration || sessionGen !== videoSessionGeneration || !previewDialogOpen) {
        return;
      }
      openPreviewFromBuffer(entry.fileName || entry.path || "-", buffer);
    } catch (error) {
      if (generation !== previewGeneration || sessionGen !== videoSessionGeneration || !previewDialogOpen) {
        return;
      }
      const errText = error instanceof Error ? error.message : String(error);
      previewStatus = "error";
      previewError = errText;
    }
  }

  async function openZipPicker(file: File, mode: "upload" | "replace", targetSubtitle: Subtitle | null) {
    const generation = ++zipGeneration;
    const sessionGen = videoSessionGeneration;
    const isStale = () => generation !== zipGeneration || sessionGen !== videoSessionGeneration;

    zipLoading = true;
    zipPickError = "";

    try {
      const entries = await listArchiveSubtitleEntries(file);
      if (isStale()) {
        return;
      }
      if (entries.length === 0) {
        zipPickError = i18n.t("details.noSubtitleFilesInArchive");
        emitToast({
          level: "error",
          message: i18n.t("toast.archiveParsingFailedTitle"),
          detail: i18n.t("toast.archiveParsingNoSubtitleMessage")
        });
        return;
      }

      zipPickMode = mode;
      zipPickTargetSubtitle = targetSubtitle;
      if (mode === "upload") {
        const preferred =
          entries.map((entry) => inferUploadLanguageLabel(`${entry.path} ${entry.fileName}`)).find((label) => label.includes("&")) ||
          inferUploadLanguageLabel(file.name) ||
          uploadLabel.trim() ||
          "zh&en";
        zipUploadLabel = preferred;
      }
      zipPickFileName = file.name;
      zipPickFile = file;
      zipPickEntries = entries;
      selectedZipEntryId = "";
      zipPickDialogOpen = true;
      emitToast({
        level: "info",
        message: i18n.t("toast.archiveParsedMessage", { count: entries.length }),
        detail: file.name
      });
    } catch (error) {
      if (isStale()) {
        return;
      }
      const errText = error instanceof Error ? error.message : String(error);
      zipPickError = i18n.t("details.parseArchiveFailed", { error: errText });
      emitToast({
        level: "error",
        message: i18n.t("toast.archiveParsingFailedTitle"),
        detail: errText
      });
    } finally {
      if (!isStale()) {
        zipLoading = false;
      }
    }
  }

  async function handlePickedFile(file: File, mode: "upload" | "replace", targetSubtitle: Subtitle | null) {
    if (isArchiveFileName(file.name)) {
      await openZipPicker(file, mode, targetSubtitle);
      return;
    }

    if (!isSubtitleFileName(file.name)) {
      zipPickError = i18n.t("details.unsupportedFileType");
      emitToast({
        level: "error",
        message: i18n.t("toast.unsupportedFileTitle"),
        detail: file.name
      });
      return;
    }

    if (mode === "upload") {
      pendingUploadFile = file;
      uploadLabel = inferUploadLanguageLabel(file.name);
      uploadConvertToAss = false;
      uploadSourceEncoding = "auto";
      uploadDialogOpen = true;
      return;
    }

    const selectedVideo = params.selectedVideo;
    if (!selectedVideo || !targetSubtitle) {
      return;
    }

    if (params.confirmReplace) {
      pendingReplace = { subtitle: targetSubtitle, file };
      return;
    }

    const success = await params.onReplace(selectedVideo, targetSubtitle, file);
    if (success) {
      zipPickError = "";
      params.onMutationSuccess?.();
    }
  }

  function onUploadFileChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;
    if (input) {
      input.value = "";
    }
    if (!file) {
      return;
    }
    void handlePickedFile(file, "upload", null);
  }

  async function onReplaceFilePicked(subtitle: Subtitle, event: Event) {
    const input = event.currentTarget as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;
    if (input) {
      input.value = "";
    }
    if (!file) {
      return;
    }
    await handlePickedFile(file, "replace", subtitle);
  }

  async function confirmUpload() {
    const selectedVideo = params.selectedVideo;
    if (!selectedVideo || !pendingUploadFile) {
      return;
    }
    const success = await params.onUpload(selectedVideo, pendingUploadFile, uploadLabel.trim(), {
      convertToAss: uploadConvertToAss && isSRTFileName(pendingUploadFile.name),
      sourceEncoding: uploadSourceEncoding
    });
    if (success) {
      resetUploadState();
      zipPickError = "";
      params.onMutationSuccess?.();
    }
  }

  async function confirmReplaceSubtitle() {
    const selectedVideo = params.selectedVideo;
    if (!pendingReplace || !selectedVideo) {
      return;
    }
    const { subtitle, file } = pendingReplace;
    const success = await params.onReplace(selectedVideo, subtitle, file);
    if (success) {
      pendingReplace = null;
      params.onMutationSuccess?.();
    }
  }

  async function onZipEntryPicked(entry: ZipSubtitleEntry) {
    const selectedVideo = params.selectedVideo;
    if (!selectedVideo || !zipPickFile) {
      return;
    }

    const archiveEntry = entry.archiveEntry || entry.path;
    if (zipPickMode === "upload") {
      const success = await params.onUpload(selectedVideo, zipPickFile, zipUploadLabel.trim(), { archiveEntry });
      if (success) {
        resetZipPickState();
        params.onMutationSuccess?.();
      }
      return;
    }

    if (!zipPickTargetSubtitle) {
      zipPickError = i18n.t("details.missingReplaceTarget");
      return;
    }

    const success = await params.onReplace(selectedVideo, zipPickTargetSubtitle, zipPickFile, { archiveEntry });
    if (success) {
      resetZipPickState();
      params.onMutationSuccess?.();
    }
  }

  async function confirmZipEntrySelection() {
    const entry = zipPickEntries.find((item) => item.id === selectedZipEntryId);
    if (!entry) {
      zipPickError = i18n.t("details.selectArchiveEntryFirst");
      return;
    }
    await onZipEntryPicked(entry);
  }

  async function confirmDeleteSubtitle(subtitle: Subtitle) {
    const selectedVideo = params.selectedVideo;
    if (!selectedVideo) {
      return;
    }
    const success = await params.onRemove(selectedVideo, subtitle);
    if (success) {
      deleteDialogSubtitleId = null;
      params.onMutationSuccess?.();
    }
  }

  async function confirmConvertSubtitle() {
    const selectedVideo = params.selectedVideo;
    if (!selectedVideo || !pendingConvertSubtitle) {
      return;
    }
    const success = await params.onConvertSubtitle(selectedVideo, pendingConvertSubtitle, convertSourceEncoding);
    if (success) {
      pendingConvertSubtitle = null;
      convertSourceEncoding = "auto";
      params.onMutationSuccess?.();
    }
  }

  async function confirmOffsetSubtitle(offsetMs: number) {
    const selectedVideo = params.selectedVideo;
    if (!selectedVideo || !pendingOffsetSubtitle) {
      return;
    }
    const success = await params.onOffsetSubtitle(selectedVideo, pendingOffsetSubtitle, offsetMs);
    if (success) {
      pendingOffsetSubtitle = null;
      offsetSeconds = "";
      params.onMutationSuccess?.();
    }
  }

  return {
    get t() {
      return i18n.t;
    },
    uploadInputRef,
    replaceInputRef,
    setUploadInputNode,
    setReplaceInputNode,
    openUploadPicker,
    get uploadDialogOpen() {
      return uploadDialogOpen;
    },
    setUploadDialogOpen(value: SetStateAction<boolean>) {
      uploadDialogOpen = resolveNext(value, uploadDialogOpen);
    },
    get pendingUploadFile() {
      return pendingUploadFile;
    },
    setPendingUploadFile(value: SetStateAction<File | null>) {
      pendingUploadFile = resolveNext(value, pendingUploadFile);
    },
    get uploadLabel() {
      return uploadLabel;
    },
    setUploadLabel(value: SetStateAction<string>) {
      uploadLabel = resolveNext(value, uploadLabel);
    },
    get uploadConvertToAss() {
      return uploadConvertToAss;
    },
    setUploadConvertToAss(value: SetStateAction<boolean>) {
      uploadConvertToAss = resolveNext(value, uploadConvertToAss);
    },
    get uploadSourceEncoding() {
      return uploadSourceEncoding;
    },
    setUploadSourceEncoding(value: SetStateAction<SubtitleSourceEncoding>) {
      uploadSourceEncoding = resolveNext(value, uploadSourceEncoding);
    },
    get zipPickDialogOpen() {
      return zipPickDialogOpen;
    },
    setZipPickDialogOpen(value: SetStateAction<boolean>) {
      zipPickDialogOpen = resolveNext(value, zipPickDialogOpen);
    },
    get zipPickMode() {
      return zipPickMode;
    },
    get zipPickFileName() {
      return zipPickFileName;
    },
    get zipPickEntries() {
      return zipPickEntries;
    },
    get zipUploadLabel() {
      return zipUploadLabel;
    },
    setZipUploadLabel(value: SetStateAction<string>) {
      zipUploadLabel = resolveNext(value, zipUploadLabel);
    },
    get selectedZipEntryId() {
      return selectedZipEntryId;
    },
    setSelectedZipEntryId(value: SetStateAction<string>) {
      selectedZipEntryId = resolveNext(value, selectedZipEntryId);
    },
    get zipPickError() {
      return zipPickError;
    },
    setZipPickError(value: SetStateAction<string>) {
      zipPickError = resolveNext(value, zipPickError);
    },
    get zipLoading() {
      return zipLoading;
    },
    get deleteDialogSubtitleId() {
      return deleteDialogSubtitleId;
    },
    setDeleteDialogSubtitleId(value: SetStateAction<string | null>) {
      deleteDialogSubtitleId = resolveNext(value, deleteDialogSubtitleId);
    },
    get pendingConvertSubtitle() {
      return pendingConvertSubtitle;
    },
    setPendingConvertSubtitle(value: SetStateAction<Subtitle | null>) {
      pendingConvertSubtitle = resolveNext(value, pendingConvertSubtitle);
    },
    get convertSourceEncoding() {
      return convertSourceEncoding;
    },
    setConvertSourceEncoding(value: SetStateAction<SubtitleSourceEncoding>) {
      convertSourceEncoding = resolveNext(value, convertSourceEncoding);
    },
    get pendingOffsetSubtitle() {
      return pendingOffsetSubtitle;
    },
    setPendingOffsetSubtitle(value: SetStateAction<Subtitle | null>) {
      pendingOffsetSubtitle = resolveNext(value, pendingOffsetSubtitle);
    },
    get offsetSeconds() {
      return offsetSeconds;
    },
    setOffsetSeconds(value: SetStateAction<string>) {
      offsetSeconds = resolveNext(value, offsetSeconds);
    },
    get pendingReplace() {
      return pendingReplace;
    },
    setPendingReplace(value: SetStateAction<{ subtitle: Subtitle; file: File } | null>) {
      pendingReplace = resolveNext(value, pendingReplace);
    },
    get previewDialogOpen() {
      return previewDialogOpen;
    },
    setPreviewDialogOpen(value: SetStateAction<boolean>) {
      const next = resolveNext(value, previewDialogOpen);
      if (!next) {
        previewGeneration += 1;
      }
      previewDialogOpen = next;
    },
    get previewTitle() {
      return previewTitle;
    },
    get previewStatus() {
      return previewStatus;
    },
    get previewError() {
      return previewError;
    },
    get previewContent() {
      return previewContent;
    },
    get previewEncoding() {
      return previewEncoding;
    },
    get previewTruncated() {
      return previewTruncated;
    },
    resetUploadState,
    resetZipPickState,
    resetPreviewState,
    onUploadFileChange,
    onReplaceFilePicked,
    handlePickedFile,
    confirmUpload,
    confirmReplaceSubtitle,
    confirmZipEntrySelection,
    confirmDeleteSubtitle,
    confirmConvertSubtitle,
    confirmOffsetSubtitle,
    openStoredSubtitlePreview,
    openArchiveSubtitlePreview
  };
}
