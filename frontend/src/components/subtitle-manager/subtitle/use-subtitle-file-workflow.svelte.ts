import { useJellyfinEnabled } from "@/hooks/use-jellyfin-enabled.svelte.ts";
import { useI18n } from "@/lib/i18n";
import { emitToast } from "@/lib/toast";
import type { Subtitle, SubtitleSourceEncoding } from "@/lib/types";
import { inferUploadLanguageLabel } from "@/lib/subtitle-language";
import {
  extractArchiveSubtitleEntry,
  isArchiveFileName,
  isSubtitleFileName,
  listArchiveSubtitleEntries,
  type ZipSubtitleEntry
} from "@/lib/subtitle-zip";

import type { SubtitleWorkspaceProps } from "../types";
import { isSRTFileName } from "./file-guards.ts";
import { decodeSubtitlePreviewContent } from "./preview-utils.ts";

export type PreviewStatus = "idle" | "loading" | "success" | "error" | "empty";

type ActionDialog = "download" | "preview";

export type SubtitleFileWorkflow = ReturnType<typeof useSubtitleFileWorkflow>;

export function useSubtitleFileWorkflow(getWorkspace: () => SubtitleWorkspaceProps, onMutationSuccess?: () => void) {
  const params = $derived(getWorkspace());
  const i18n = useI18n();
  const jellyfin = useJellyfinEnabled();
  const canPlayPreview = $derived(jellyfin.enabled && Boolean(params.selectedVideo));
  const currentAction = $derived(
    params.subtitleAction?.videoId === params.selectedVideo?.id ? params.subtitleAction?.kind : undefined
  );
  let actionDialog = $state<ActionDialog | null>(null);

  $effect(() => {
    if (!canPlayPreview && actionDialog === "preview") actionDialog = null;
  });

  const uploadInputRef: { current: HTMLInputElement | null } = { current: null };

  let pendingUploadFile = $state<File | null>(null);
  let uploadLabel = $state("zh&en");
  let uploadConvertToAss = $state(false);
  let uploadSourceEncoding = $state<SubtitleSourceEncoding>("auto");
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
  let previewGeneration = 0;
  let zipGeneration = 0;

  $effect(() => {
    return () => {
      previewGeneration += 1;
      zipGeneration += 1;
    };
  });

  function resetZipPickState() {
    zipGeneration += 1;
    zipPickFile = null;
    zipPickEntries = [];
    zipPickTargetSubtitle = null;
    zipUploadLabel = "zh&en";
    selectedZipEntryId = "";
    zipPickError = "";
    zipLoading = false;
  }

  function resetUploadState() {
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

  let previousVideoId = getWorkspace().selectedVideo?.id;
  $effect.pre(() => {
    const currentVideoId = params.selectedVideo?.id;
    if (previousVideoId !== currentVideoId) {
      previousVideoId = currentVideoId;
      actionDialog = null;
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

  async function openPreview(name: string, load: () => Promise<ArrayBuffer>) {
    const generation = ++previewGeneration;
    previewDialogOpen = true;
    previewTitle = name || "-";
    previewStatus = "loading";
    previewError = "";
    previewContent = "";
    previewEncoding = "";
    previewTruncated = false;

    try {
      const buffer = await load();
      if (generation !== previewGeneration) return;
      const decoded = decodeSubtitlePreviewContent(buffer);
      previewEncoding = decoded.encoding;
      if (!decoded.text.trim()) {
        previewStatus = "empty";
        return;
      }
      previewStatus = "success";
      previewContent = decoded.text;
      previewTruncated = decoded.truncated;
    } catch (error) {
      if (generation !== previewGeneration) return;
      previewStatus = "error";
      previewError = error instanceof Error ? error.message : String(error);
    }
  }

  async function openStoredSubtitlePreview(subtitle: Subtitle) {
    const video = params.selectedVideo;
    if (video) {
      await openPreview(subtitle.fileName, () => params.onPreviewSubtitle(video, subtitle));
    }
  }

  function openArchiveSubtitlePreview(entry: ZipSubtitleEntry) {
    const source = entry.sourceFile || zipPickFile;
    const entryPath = entry.archiveEntry || entry.path;
    return openPreview(entry.fileName || entry.path, () => {
      if (!source || !entryPath) {
        throw new Error(i18n.t("details.parseArchiveFailed", { error: i18n.t("details.missingArchiveEntry") }));
      }
      return extractArchiveSubtitleEntry(source, entryPath);
    });
  }

  async function openZipPicker(file: File, targetSubtitle: Subtitle | null) {
    const generation = ++zipGeneration;
    const isStale = () => generation !== zipGeneration;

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

      zipPickTargetSubtitle = targetSubtitle;
      if (!targetSubtitle) {
        const preferred =
          entries.map((entry) => inferUploadLanguageLabel(`${entry.path} ${entry.fileName}`)).find((label) => label.includes("&")) ||
          inferUploadLanguageLabel(file.name) ||
          uploadLabel.trim() ||
          "zh&en";
        zipUploadLabel = preferred;
      }
      zipPickFile = file;
      zipPickEntries = entries;
      selectedZipEntryId = "";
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

  async function handlePickedFile(event: Event, targetSubtitle: Subtitle | null) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    if (isArchiveFileName(file.name)) {
      await openZipPicker(file, targetSubtitle);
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

    if (!targetSubtitle) {
      pendingUploadFile = file;
      uploadLabel = inferUploadLanguageLabel(file.name);
      uploadConvertToAss = false;
      uploadSourceEncoding = "auto";
      return;
    }

    if (params.selectedVideo) {
      pendingReplace = { subtitle: targetSubtitle, file };
    }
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
      onMutationSuccess?.();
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
      onMutationSuccess?.();
    }
  }

  async function confirmZipEntrySelection() {
    const entry = zipPickEntries.find((item) => item.id === selectedZipEntryId);
    if (!entry) {
      zipPickError = i18n.t("details.selectArchiveEntryFirst");
      return;
    }
    const video = params.selectedVideo;
    if (!video || !zipPickFile) return;

    const archiveEntry = entry.archiveEntry || entry.path;
    const success = zipPickTargetSubtitle
      ? await params.onReplace(video, zipPickTargetSubtitle, zipPickFile, { archiveEntry })
      : await params.onUpload(video, zipPickFile, zipUploadLabel.trim(), { archiveEntry });
    if (success) {
      resetZipPickState();
      onMutationSuccess?.();
    }
  }

  async function confirmDeleteSubtitle(subtitle: Subtitle) {
    const selectedVideo = params.selectedVideo;
    if (!selectedVideo) {
      return;
    }
    const success = await params.onRemove(selectedVideo, subtitle);
    if (success) {
      deleteDialogSubtitleId = null;
      onMutationSuccess?.();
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
      onMutationSuccess?.();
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
      onMutationSuccess?.();
    }
  }

  return {
    get canPlayPreview() {
      return canPlayPreview;
    },
    get actionDialog() {
      return actionDialog;
    },
    setActionDialog(dialog: ActionDialog, open = true) {
      if (open || actionDialog === dialog) actionDialog = open ? dialog : null;
    },
    get uploadPending() {
      return currentAction === "upload";
    },
    get downloadPending() {
      return currentAction === "download";
    },
    uploadInputRef,
    openUploadPicker,
    get uploadDialogOpen() {
      return pendingUploadFile !== null;
    },
    get pendingUploadFile() {
      return pendingUploadFile;
    },
    get uploadLabel() {
      return uploadLabel;
    },
    setUploadLabel(value: string) {
      uploadLabel = value;
    },
    get uploadConvertToAss() {
      return uploadConvertToAss;
    },
    setUploadConvertToAss(value: boolean) {
      uploadConvertToAss = value;
    },
    get uploadSourceEncoding() {
      return uploadSourceEncoding;
    },
    setUploadSourceEncoding(value: SubtitleSourceEncoding) {
      uploadSourceEncoding = value;
    },
    get zipPickDialogOpen() {
      return zipPickFile !== null;
    },
    get zipPickMode(): "upload" | "replace" {
      return zipPickTargetSubtitle ? "replace" : "upload";
    },
    get zipPickFileName() {
      return zipPickFile?.name ?? "";
    },
    get zipPickEntries() {
      return zipPickEntries;
    },
    get zipUploadLabel() {
      return zipUploadLabel;
    },
    setZipUploadLabel(value: string) {
      zipUploadLabel = value;
    },
    get selectedZipEntryId() {
      return selectedZipEntryId;
    },
    setSelectedZipEntryId(value: string) {
      selectedZipEntryId = value;
      zipPickError = "";
    },
    get zipPickError() {
      return zipPickError;
    },
    get zipLoading() {
      return zipLoading;
    },
    get deleteDialogSubtitleId() {
      return deleteDialogSubtitleId;
    },
    setDeleteDialogSubtitleId(value: string | null) {
      deleteDialogSubtitleId = value;
    },
    get pendingConvertSubtitle() {
      return pendingConvertSubtitle;
    },
    setPendingConvertSubtitle(value: Subtitle | null) {
      pendingConvertSubtitle = value;
      convertSourceEncoding = "auto";
    },
    get convertSourceEncoding() {
      return convertSourceEncoding;
    },
    setConvertSourceEncoding(value: SubtitleSourceEncoding) {
      convertSourceEncoding = value;
    },
    get pendingOffsetSubtitle() {
      return pendingOffsetSubtitle;
    },
    setPendingOffsetSubtitle(value: Subtitle | null) {
      pendingOffsetSubtitle = value;
      offsetSeconds = "";
    },
    get offsetSeconds() {
      return offsetSeconds;
    },
    setOffsetSeconds(value: string) {
      offsetSeconds = value;
    },
    get pendingReplace() {
      return pendingReplace;
    },
    cancelReplace() {
      pendingReplace = null;
    },
    get previewDialogOpen() {
      return previewDialogOpen;
    },
    setPreviewDialogOpen(value: boolean) {
      if (!value) {
        previewGeneration += 1;
      }
      previewDialogOpen = value;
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
    onUploadFileChange: (event: Event) => handlePickedFile(event, null),
    onReplaceFilePicked: (subtitle: Subtitle, event: Event) => handlePickedFile(event, subtitle),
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
