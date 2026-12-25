import type {
  BatchSubtitleUploadResult,
  SubHDDownloadOptions,
  SubHDSearchPage,
  SubHDSeasonInstallOptions,
  SubHDSeasonInstallResult,
  SubHDSeasonPacksResult,
  SubHDSeasonPrepareOptions,
  SubHDSeasonPrepareResult,
  Video
} from "@/lib/types";
import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";

import type { ControllerRuntime } from "./controller-runtime";
import type { SubtitleRefresh } from "./controller-subtitle-refresh";

function normalizeProviderId(providerId?: string) {
  return providerId?.trim() || "subhd";
}

export function createSubtitleSubHDActions(
  runtime: ControllerRuntime,
  refresh: SubtitleRefresh
) {
  const {
    setSubtitleActionPending,
    beginUpload,
    endUpload,
    notifySuccess,
    notifyInfo,
    reportRequestError
  } = runtime;
  const { refreshAfterSubtitleMutation, refreshTvAfterBatch } = refresh;

  async function searchSubHDSubtitles(
    video: Video,
    opts: { query?: string; page?: number; providerId?: string; signal?: AbortSignal } = {}
  ) {
    const params = new URLSearchParams();
    const query = (opts.query ?? "").trim();
    if (query) {
      params.set("q", query);
    }
    if (opts.page && opts.page > 1) {
      params.set("page", String(opts.page));
    }
    const qs = params.toString();
    const providerId = normalizeProviderId(opts.providerId);
    const path = `/api/videos/${video.id}/subtitles/providers/${encodeURIComponent(providerId)}/search${qs ? `?${qs}` : ""}`;
    return requestPayload<SubHDSearchPage>(path, opts.signal ? { signal: opts.signal } : undefined);
  }

  async function searchSubHDSeasonPacks(
    video: Video,
    opts: { query?: string; season?: number; providerId?: string; signal?: AbortSignal } = {}
  ) {
    const params = new URLSearchParams();
    const query = (opts.query ?? "").trim();
    if (query) {
      params.set("q", query);
    }
    if (typeof opts.season === "number" && opts.season >= 0) {
      params.set("season", String(opts.season));
    }
    const qs = params.toString();
    const providerId = normalizeProviderId(opts.providerId);
    const path = `/api/videos/${video.id}/subtitles/providers/${encodeURIComponent(providerId)}/season-packs${qs ? `?${qs}` : ""}`;
    return requestPayload<SubHDSeasonPacksResult>(path, opts.signal ? { signal: opts.signal } : undefined);
  }

  async function downloadSubHDSubtitle(video: Video, sid: string, options: SubHDDownloadOptions = {}) {
    const providerId = normalizeProviderId(options.providerId);
    const previousSubtitleCount = video.subtitles.length;
    setSubtitleActionPending({
      kind: "download",
      videoId: video.id
    });
    beginUpload("status.downloadingSubtitle");
    try {
      const body: Record<string, string> = { sid };
      if (options.label?.trim()) {
        body.label = options.label.trim();
      }
      if (options.replaceId?.trim()) {
        body.replaceId = options.replaceId.trim();
      }
      if (options.archiveEntry?.trim()) {
        body.archiveEntry = options.archiveEntry.trim();
      }
      await requestPayload(`/api/videos/${video.id}/subtitles/providers/${encodeURIComponent(providerId)}/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      await refreshAfterSubtitleMutation(video, previousSubtitleCount);
      notifySuccess(runtime.t("toast.subtitleDownloadedTitle"), video.title || video.fileName);
      return true;
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === "archive_multiple_entries") {
        throw error;
      }
      reportRequestError("error.providerDownloadFailed", error);
      return false;
    } finally {
      endUpload();
      setSubtitleActionPending(null);
    }
  }

  async function prepareSubHDSeasonPack(options: SubHDSeasonPrepareOptions) {
    const providerId = normalizeProviderId(options.providerId);
    beginUpload("status.downloadingSubtitle");
    try {
      return await requestPayload<SubHDSeasonPrepareResult>(`/api/subtitles/providers/${encodeURIComponent(providerId)}/season-prepare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sid: options.sid,
          videoIds: options.videoIds,
          season: options.season && options.season > 0 ? options.season : undefined,
          languagePreference: options.languagePreference || "bilingual",
          formatPreference: options.formatPreference || "any",
          skipExisting: Boolean(options.skipExisting),
          label: options.label || ""
        })
      });
    } catch (error) {
      reportRequestError("error.providerDownloadFailed", error);
      throw error;
    } finally {
      endUpload();
    }
  }

  async function installSubHDSeasonPack(options: SubHDSeasonInstallOptions): Promise<BatchSubtitleUploadResult> {
    const providerId = normalizeProviderId(options.providerId);
    const mappings = options.mappings || [];
    if (mappings.length === 0) {
      return { total: 0, success: 0, failed: 0, errors: [] };
    }
    setSubtitleActionPending({
      kind: "batch",
      videoId: mappings[0]?.videoId || ""
    });
    beginUpload("status.uploadingSubtitleFilesProgress", { current: 0, total: mappings.length });
    const errors: string[] = [];
    let success = 0;
    try {
      const result = await requestPayload<SubHDSeasonInstallResult>(`/api/subtitles/providers/${encodeURIComponent(providerId)}/season-install`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cacheToken: options.cacheToken,
          mappings: mappings.map((m) => ({
            videoId: m.videoId,
            archiveEntry: m.archiveEntry,
            label: m.label || ""
          }))
        })
      });
      for (const row of result.results || []) {
        if (row.ok) {
          success += 1;
        } else {
          errors.push(`${row.archiveEntry || "?"} -> ${row.videoId}: ${row.error || runtime.t("toast.seasonInstallFailed")}`);
        }
      }
    } catch (error) {
      const errorText = error instanceof Error ? error.message : String(error);
      errors.push(errorText);
    } finally {
      const refreshError = await refreshTvAfterBatch("toast.seasonInstallRefreshFailed");
      if (refreshError) errors.push(refreshError);
      endUpload();
      setSubtitleActionPending(null);
    }

    const total = mappings.length;
    const failed = Math.max(0, total - success);
    if (failed > 0 || errors.length > 0) {
      notifyInfo(runtime.t("toast.batchWarningsTitle"), runtime.t("toast.batchSuccessMessage", { success, total }));
    } else {
      notifySuccess(runtime.t("toast.batchSuccessMessage", { success, total }));
    }
    return { total, success, failed, errors };
  }

  return {
    searchSubHDSubtitles,
    searchSubHDSeasonPacks,
    downloadSubHDSubtitle,
    prepareSubHDSeasonPack,
    installSubHDSeasonPack
  };
}
