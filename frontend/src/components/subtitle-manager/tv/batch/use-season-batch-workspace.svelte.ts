import { untrack } from "svelte";

import { useI18n } from "@/lib/i18n";
import type {
  BatchSubtitleUploadItem,
  BatchSubtitleUploadResult,
  SubHDSearchResult,
  SubHDSeasonSuggestedMapping,
  SubtitleProviderInfo,
  Video
} from "@/lib/types";
import { requestPayload } from "@/lib/subtitle-manager/api-client";
import { emitToast } from "@/lib/toast";
import { buildSubtitleSearchLinksByKeyword } from "@/lib/subtitle-search";
import type { ZipSubtitleEntry } from "@/lib/subtitle-zip";
import type { BatchLanguagePreference, SeasonBatchMappingFilter, SeasonBatchRowView } from "../../types";
import {
  applyBatchEntryPreferences,
  buildSeasonBatchRows,
  buildSeasonBatchRowsFromSubHDSuggestions,
  buildSeasonBatchRowViews,
  collectBatchEntriesFromFiles,
  filterSeasonBatchRowViews,
  getLanguageTypesFromEntries,
  getSubtitleFormatsFromEntries,
  normalizeSubtitleFormat,
  summarizeFileNames,
  summarizeSeasonBatchRows
} from "../batch-utils";
import { mapSubHDPrepareEntries } from "./season-batch-entries";
import {
  buildDefaultSeasonQuery,
  filterVideosForSeason,
  parseSeasonNumber,
  scoreSeasonPackResult
} from "./season-query";
import type { BatchSourceMode, TvSeasonBatchUploadWorkspaceProps } from "./types";
import { ROW_SELECT_PENDING, ROW_SELECT_SKIPPED } from "./types";

export function useSeasonBatchWorkspace(props: Omit<TvSeasonBatchUploadWorkspaceProps, "className">) {
  const i18n = useI18n();
  const t = i18n.t;
  const batchInputRef: { current: HTMLInputElement | null } = { current: null };

  const selectedSeries = $derived(props.selectedSeries ?? null);
  const selectedSeason = $derived(props.selectedSeason ?? "");
  const seasonVideos = $derived(props.seasonVideos ?? []);
  const busy = $derived(props.busy);
  const uploading = $derived(props.uploading);
  const uploadingMessage = $derived(props.uploadingMessage);
  const autoSearchOnMount = $derived(props.autoSearchOnMount ?? false);
  const seasonCallbacksEnabled = $derived(
    Boolean(props.onSearchSubHDSeasonPacks && props.onPrepareSubHDSeason && props.onInstallSubHDSeason)
  );
  let seasonPackProviders = $state.raw<SubtitleProviderInfo[]>([]);
  let providersLoaded = $state(false);
  let providersRequested = false;
  let selectedProviderId = $state("");
  const seasonPackEnabled = $derived(
    seasonCallbacksEnabled && providersLoaded && seasonPackProviders.length > 0
  );
  const providerName = $derived(
    seasonPackProviders.find((provider) => provider.id === selectedProviderId)?.name || "SubHD"
  );

  let sourceMode = $state<BatchSourceMode>("local");
  let batchPreparing = $state(false);
  let batchInputFiles = $state.raw<File[]>([]);
  let batchRawEntries = $state.raw<ZipSubtitleEntry[]>([]);
  let batchRows = $state.raw<SeasonBatchRowView[]>([]);
  let batchCandidates = $state.raw<Video[]>([]);
  let batchLanguagePreference = $state<BatchLanguagePreference>("bilingual");
  let batchFormatPreference = $state("any");
  let batchLabel = $state("");
  let batchBlockingError = $state("");
  let batchNotices = $state.raw<string[]>([]);
  let batchResult = $state.raw<BatchSubtitleUploadResult | null>(null);
  let batchFilter = $state<SeasonBatchMappingFilter>("all");

  const initialDefaultQuery = untrack(() => buildDefaultSeasonQuery(selectedSeries, selectedSeason, seasonVideos));
  let subhdQuery = $state(initialDefaultQuery);
  let subhdSearching = $state(false);
  let subhdResults = $state.raw<SubHDSearchResult[]>([]);
  let selectedSubhdSid = $state("");
  let subhdCacheToken = $state("");
  let subhdPackName = $state("");
  let subhdSuggestions = $state.raw<SubHDSeasonSuggestedMapping[]>([]);
  let subhdTitlePage = $state.raw<{ doubanId?: string; title?: string; url?: string; message?: string }>({});
  let skipExisting = $state(true);

  const seasonNumber = $derived(parseSeasonNumber(selectedSeason));
  const externalSearchLinks = $derived(
    buildSubtitleSearchLinksByKeyword(
      subhdQuery || buildDefaultSeasonQuery(selectedSeries, selectedSeason, seasonVideos)
    )
  );

  $effect(() => {
    if (providersRequested || !seasonCallbacksEnabled) {
      return;
    }
    providersRequested = true;
    const controller = new AbortController();
    void (async () => {
      try {
        const result = await requestPayload<{ items: SubtitleProviderInfo[] }>("/api/subtitles/providers", {
          signal: controller.signal
        });
        if (controller.signal.aborted) {
          return;
        }
        const list = (result.items || []).filter(
          (provider) => provider.enabled && (provider.capabilities || []).includes("season_packs")
        );
        seasonPackProviders = list;
        if (!selectedProviderId) {
          selectedProviderId =
            list.find((provider) => provider.id === "subhd")?.id || list[0]?.id || "";
        }
      } catch {
        if (controller.signal.aborted) {
          return;
        }
        seasonPackProviders = [];
      } finally {
        if (!controller.signal.aborted) {
          providersLoaded = true;
        }
      }
    })();
    return () => {
      controller.abort();
    };
  });

  $effect(() => {
    if (providersLoaded && !seasonPackEnabled && sourceMode === "provider") {
      sourceMode = "local";
    }
  });

  let previousDefaultQuery = initialDefaultQuery;
  $effect(() => {
    const defaultQuery = buildDefaultSeasonQuery(selectedSeries, selectedSeason, seasonVideos);
    if (previousDefaultQuery !== defaultQuery) {
      previousDefaultQuery = defaultQuery;
      subhdQuery = defaultQuery;
    }
  });

  let searchGeneration = 0;
  let searchAbortController: AbortController | null = null;
  let prepareGeneration = 0;

  function cancelSeasonSearch() {
    searchGeneration += 1;
    searchAbortController?.abort();
    searchAbortController = null;
    subhdSearching = false;
  }

  function invalidatePrepare() {
    prepareGeneration += 1;
    batchPreparing = false;
  }

  let autoSearchStarted = false;
  $effect(() => {
    void selectedSeries?.key;
    void selectedSeason;
    autoSearchStarted = false;
    return () => {
      cancelSeasonSearch();
      invalidatePrepare();
    };
  });

  const batchPreferenceEntries = $derived.by(() => {
    const archiveEntries = batchRawEntries.filter((entry) => /\.(zip|7z|rar)\//i.test(entry.path));
    return archiveEntries.length > 0 ? archiveEntries : batchRawEntries;
  });

  const batchLanguageOptions = $derived(getLanguageTypesFromEntries(batchPreferenceEntries));
  const batchFormatOptions = $derived(getSubtitleFormatsFromEntries(batchPreferenceEntries));
  const showBatchLanguageSelector = $derived(batchLanguageOptions.length > 1);
  const showBatchFormatSelector = $derived(batchFormatOptions.length > 1);

  const preferredLanguage = $derived.by<BatchLanguagePreference>(() => {
    if (batchLanguageOptions.length <= 1) {
      return batchLanguagePreference === "any" ? "any" : batchLanguageOptions[0] || batchLanguagePreference;
    }
    return batchLanguagePreference !== "any" && batchLanguageOptions.includes(batchLanguagePreference)
      ? batchLanguagePreference
      : batchLanguageOptions[0];
  });
  $effect(() => {
    if (preferredLanguage !== batchLanguagePreference) {
      batchLanguagePreference = preferredLanguage;
    }
  });

  const normalizedFormat = $derived(normalizeSubtitleFormat(batchFormatPreference));
  const preferredFormat = $derived(
    batchFormatOptions.length <= 1
      ? "any"
      : batchFormatOptions.includes(normalizedFormat)
        ? normalizedFormat
        : batchFormatOptions[0]
  );
  $effect(() => {
    if (preferredFormat !== batchFormatPreference) {
      batchFormatPreference = preferredFormat;
    }
  });

  const generatedRows = $derived.by<SeasonBatchRowView[]>(() => {
    if (batchCandidates.length === 0 || batchRawEntries.length === 0) {
      return [];
    }

    const defaultSeason = seasonNumber > 0 ? seasonNumber : 0;
    const effectiveLanguagePreference = showBatchLanguageSelector ? batchLanguagePreference : "any";
    const effectiveFormatPreference = showBatchFormatSelector ? normalizeSubtitleFormat(batchFormatPreference) : "any";

    // Provider prepare: apply language/format preferences across all prepared archive entries
    // while preserving server episode matches and skipExisting semantics.
    if (sourceMode === "provider" && subhdCacheToken) {
      return buildSeasonBatchRowViews(
        buildSeasonBatchRowsFromSubHDSuggestions(batchRawEntries, subhdSuggestions, defaultSeason, {
          videos: batchCandidates,
          languagePreference: effectiveLanguagePreference,
          formatPreference: effectiveFormatPreference,
          skipExisting
        }),
        batchCandidates
      );
    }

    // Local upload: FE owns preference filtering + S/E auto-map.
    const preferred = applyBatchEntryPreferences(
      batchRawEntries,
      effectiveLanguagePreference,
      effectiveFormatPreference,
      defaultSeason
    );
    return buildSeasonBatchRowViews(buildSeasonBatchRows(batchCandidates, preferred.entries, defaultSeason), batchCandidates);
  });

  // Preserve manual mappings until their actual inputs change, without an effect cascade.
  let previousGeneratedRows = untrack(() => generatedRows);
  $effect(() => {
    if (previousGeneratedRows !== generatedRows) {
      previousGeneratedRows = generatedRows;
      batchRows = generatedRows;
    }
  });

  const batchSummary = $derived(summarizeSeasonBatchRows(batchRows));
  const filteredBatchRows = $derived(filterSeasonBatchRowViews(batchRows, batchFilter));
  const showMappingStep = $derived(batchRawEntries.length > 0 && (sourceMode !== "provider" || Boolean(subhdCacheToken)));
  const showSelectStep = $derived(!showMappingStep);

  function setBatchLanguagePreference(value: BatchLanguagePreference) {
    batchLanguagePreference = value;
  }

  function setBatchFormatPreference(value: string) {
    batchFormatPreference = value;
  }

  function setBatchLabel(value: string) {
    batchLabel = value;
  }

  function setBatchFilter(value: SeasonBatchMappingFilter) {
    batchFilter = value;
  }

  function setSubhdQuery(value: string) {
    subhdQuery = value;
  }

  function setSelectedSubhdSid(value: string) {
    selectedSubhdSid = value;
  }

  function setSkipExisting(value: boolean) {
    skipExisting = value;
  }

  async function onBatchFilesSelected(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length === 0) {
      return;
    }

    const generation = ++prepareGeneration;
    const targetSeasonNumber = seasonNumber;
    batchPreparing = true;
    batchInputFiles = files;
    batchBlockingError = "";
    batchNotices = [];
    batchResult = null;
    batchRows = [];
    batchRawEntries = [];
    batchCandidates = [];
    batchLanguagePreference = "any";
    batchFormatPreference = "any";
    batchFilter = "all";

    try {
      const loaded = await props.onLoadBatchCandidates();
      if (generation !== prepareGeneration || sourceMode !== "local") {
        return;
      }
      const candidates = filterVideosForSeason(loaded, targetSeasonNumber);
      if (candidates.length === 0) {
        batchBlockingError = t("batch.noEpisodesAvailable");
        return;
      }

      const { entries, unsupported, archiveErrors } = await collectBatchEntriesFromFiles(files, t);
      if (generation !== prepareGeneration || sourceMode !== "local") {
        return;
      }
      batchCandidates = candidates;

      if (entries.length === 0) {
        const reasons: string[] = [];
        if (archiveErrors.length > 0) {
          reasons.push(t("batch.archiveErrors", { value: summarizeFileNames(archiveErrors, t) }));
        }
        if (unsupported.length > 0) {
          reasons.push(t("batch.unsupportedFiles", { value: summarizeFileNames(unsupported, t) }));
        }
        batchBlockingError = reasons.join(" | ") || t("common.noSubtitles");
        return;
      }

      const notices: string[] = [];
      if (unsupported.length > 0) {
        notices.push(t("batch.ignoredUnsupported", { value: summarizeFileNames(unsupported, t) }));
      }
      if (archiveErrors.length > 0) {
        notices.push(t("batch.skippedArchives", { value: summarizeFileNames(archiveErrors, t) }));
      }
      batchNotices = notices;
      batchRawEntries = entries;

      emitToast({
        level: "info",
        message: t("toast.batchPreparedMessage", { count: entries.length })
      });
    } catch (error) {
      if (generation !== prepareGeneration || sourceMode !== "local") {
        return;
      }
      const errText = error instanceof Error ? error.message : String(error);
      batchBlockingError = t("batch.prepareFailed", { error: errText });
      emitToast({
        level: "error",
        message: t("toast.batchPreparationFailedTitle"),
        detail: errText
      });
    } finally {
      if (generation === prepareGeneration) {
        batchPreparing = false;
      }
    }
  }

  function updateBatchRowSelection(rowId: string, value: string) {
    batchRows = buildSeasonBatchRowViews(
      batchRows.map((row) => {
        if (row.id !== rowId) {
          return row;
        }

        if (value === ROW_SELECT_PENDING) {
          return {
            ...row,
            selectedVideoId: "",
            skipped: false
          };
        }

        if (value === ROW_SELECT_SKIPPED) {
          return {
            ...row,
            selectedVideoId: "",
            skipped: true
          };
        }

        return {
          ...row,
          selectedVideoId: value,
          skipped: false
        };
      }),
      batchCandidates
    );
  }

  function resetPreparedState() {
    invalidatePrepare();
    batchInputFiles = [];
    batchRawEntries = [];
    batchRows = [];
    batchCandidates = [];
    batchBlockingError = "";
    batchNotices = [];
    batchResult = null;
    batchFilter = "all";
    subhdCacheToken = "";
    subhdPackName = "";
    subhdSuggestions = [];
  }

  function backToSelectStep() {
    resetPreparedState();
    if (sourceMode === "provider") {
      batchNotices = [];
    }
  }

  function switchSourceMode(mode: BatchSourceMode) {
    if (mode === sourceMode) {
      return;
    }
    cancelSeasonSearch();
    sourceMode = mode;
    resetPreparedState();
    subhdResults = [];
    selectedSubhdSid = "";
    subhdTitlePage = {};
    batchNotices = [];
    if (mode === "provider" && selectedProviderId && providersLoaded) {
      void searchSubHDSeason();
    }
  }

  function switchSeasonProvider(nextProviderId: string) {
    if (!nextProviderId || nextProviderId === selectedProviderId) {
      return;
    }
    cancelSeasonSearch();
    selectedProviderId = nextProviderId;
    resetPreparedState();
    subhdResults = [];
    selectedSubhdSid = "";
    subhdTitlePage = {};
    batchNotices = [];
    if (sourceMode === "provider" && seasonPackEnabled) {
      void searchSubHDSeason();
    }
  }

  async function searchSubHDSeason(queryOverride?: string) {
    const onSearch = props.onSearchSubHDSeasonPacks;
    const targetProviderId = selectedProviderId;
    if (!onSearch || !targetProviderId) {
      return;
    }
    cancelSeasonSearch();
    const controller = new AbortController();
    searchAbortController = controller;
    const generation = ++searchGeneration;
    const targetSeasonNumber = seasonNumber;
    const isStale = () =>
      controller.signal.aborted ||
      generation !== searchGeneration ||
      selectedProviderId !== targetProviderId ||
      sourceMode !== "provider";

    subhdSearching = true;
    batchBlockingError = "";
    subhdTitlePage = {};
    try {
      let candidates = batchCandidates;
      if (candidates.length === 0) {
        candidates = filterVideosForSeason(await props.onLoadBatchCandidates(), targetSeasonNumber);
        if (isStale()) {
          return;
        }
        batchCandidates = candidates;
      }
      const anchor = candidates[0] || seasonVideos[0];
      if (!anchor) {
        batchBlockingError = t("batch.noEpisodesAvailable");
        return;
      }

      const effectiveQuery = (queryOverride ?? subhdQuery).trim();
      const page = await onSearch(anchor, {
        query: effectiveQuery || undefined,
        season: targetSeasonNumber >= 0 ? targetSeasonNumber : undefined,
        providerId: targetProviderId,
        signal: controller.signal
      });
      if (isStale()) {
        return;
      }
      const items = Array.isArray(page.items) ? [...page.items] : [];
      items.sort((a, b) => scoreSeasonPackResult(b, targetSeasonNumber) - scoreSeasonPackResult(a, targetSeasonNumber));
      subhdResults = items;
      const best = items.find((item) => item.installable) || items[0];
      selectedSubhdSid = best?.sid || "";
      if (page.query) {
        subhdQuery = page.query;
      }
      subhdTitlePage = {
        doubanId: page.doubanId,
        title: page.title,
        url: page.titlePageUrl,
        message: page.message
      };
      if (items.length === 0) {
        batchNotices = [page.message?.trim() ? page.message : t("batch.subhd.noPacks")];
      } else {
        batchNotices = [];
      }
    } catch (error) {
      if (isStale() || (error instanceof DOMException && error.name === "AbortError")) {
        return;
      }
      const errText = error instanceof Error ? error.message : String(error);
      batchBlockingError = errText;
      subhdResults = [];
      selectedSubhdSid = "";
    } finally {
      if (generation === searchGeneration) {
        subhdSearching = false;
        if (searchAbortController === controller) {
          searchAbortController = null;
        }
      }
    }
  }

  const autoSearchQuery = $derived(buildDefaultSeasonQuery(selectedSeries, selectedSeason, seasonVideos));

  $effect(() => {
    void autoSearchOnMount;
    void providersLoaded;
    void seasonPackEnabled;
    void selectedProviderId;
    void (selectedSeries?.key ?? "");
    void selectedSeason;
    void autoSearchQuery;
    if (!autoSearchOnMount || !providersLoaded || !seasonPackEnabled || !selectedProviderId || autoSearchStarted) {
      return;
    }
    autoSearchStarted = true;
    const query = autoSearchQuery;
    untrack(() => {
      sourceMode = "provider";
      subhdQuery = query;
      void searchSubHDSeason(query);
    });
  });

  async function prepareSelectedSubHDPack() {
    const onPrepare = props.onPrepareSubHDSeason;
    const targetProviderId = selectedProviderId;
    if (!onPrepare || !targetProviderId) {
      return;
    }
    const sid = selectedSubhdSid.trim();
    if (!sid) {
      batchBlockingError = t("batch.subhd.selectResult");
      return;
    }

    const generation = ++prepareGeneration;
    const targetSeasonNumber = seasonNumber;
    const isStale = () =>
      generation !== prepareGeneration ||
      selectedProviderId !== targetProviderId ||
      sourceMode !== "provider";

    batchPreparing = true;
    batchBlockingError = "";
    batchResult = null;
    batchRows = [];
    batchRawEntries = [];
    subhdCacheToken = "";
    subhdPackName = "";

    try {
      let candidates = batchCandidates;
      if (candidates.length === 0) {
        candidates = filterVideosForSeason(await props.onLoadBatchCandidates(), targetSeasonNumber);
      } else {
        candidates = filterVideosForSeason(candidates, targetSeasonNumber);
      }
      if (isStale()) {
        return;
      }
      if (candidates.length === 0) {
        batchBlockingError = t("batch.noEpisodesAvailable");
        return;
      }
      batchCandidates = candidates;

      const prepared = await onPrepare({
        providerId: targetProviderId,
        sid,
        videoIds: candidates.map((video) => video.id),
        season: targetSeasonNumber > 0 ? targetSeasonNumber : undefined,
        languagePreference: batchLanguagePreference,
        formatPreference: batchFormatPreference,
        skipExisting,
        label: batchLabel.trim()
      });
      if (isStale()) {
        return;
      }

      const entries = mapSubHDPrepareEntries(prepared);

      if (entries.length === 0) {
        batchBlockingError = t("common.noSubtitles");
        return;
      }

      subhdCacheToken = prepared.cacheToken;
      subhdPackName = prepared.fileName || sid;
      subhdSuggestions = prepared.suggestedMappings || [];
      batchRawEntries = entries;
      batchNotices = prepared.notices || [];

      emitToast({
        level: "info",
        message: t("toast.batchPreparedMessage", { count: entries.length }),
        detail: prepared.fileName
      });
    } catch (error) {
      if (isStale()) {
        return;
      }
      const errText = error instanceof Error ? error.message : String(error);
      batchBlockingError = t("batch.prepareFailed", { error: errText });
      emitToast({
        level: "error",
        message: t("toast.batchPreparationFailedTitle"),
        detail: errText
      });
    } finally {
      if (generation === prepareGeneration) {
        batchPreparing = false;
      }
    }
  }

  async function submitSeasonBatch() {
    if (batchRows.length === 0 || batchCandidates.length === 0) {
      return;
    }

    const videosById: Record<string, Video> = {};
    for (const video of batchCandidates) {
      videosById[video.id] = video;
    }
    const label = batchLabel.trim();

    if (sourceMode === "provider") {
      const onInstall = props.onInstallSubHDSeason;
      if (!onInstall || !subhdCacheToken) {
        batchBlockingError = t("batch.subhd.prepareFirst");
        return;
      }
      const mappings: { videoId: string; archiveEntry: string; label: string }[] = [];
      for (const row of batchRows) {
        if (!row.selectedVideoId || row.skipped) {
          continue;
        }
        if (!videosById[row.selectedVideoId]) {
          continue;
        }
        const archiveEntry = row.entry.archiveEntry || row.entry.path;
        if (!archiveEntry) {
          continue;
        }
        mappings.push({
          videoId: row.selectedVideoId,
          archiveEntry,
          label
        });
      }
      if (mappings.length === 0) {
        batchBlockingError = t("batch.mapAtLeastOne");
        return;
      }
      batchBlockingError = "";
      const result = await onInstall({ providerId: selectedProviderId, cacheToken: subhdCacheToken, mappings });
      batchResult = result;
      return;
    }

    const items: BatchSubtitleUploadItem[] = [];
    for (const row of batchRows) {
      if (!row.selectedVideoId || row.skipped) {
        continue;
      }
      const matchedVideo = videosById[row.selectedVideoId];
      if (!matchedVideo) {
        continue;
      }
      const archiveEntry = row.entry.archiveEntry;
      const sourceFile = row.entry.sourceFile;
      if (archiveEntry && sourceFile) {
        items.push({
          video: matchedVideo,
          file: sourceFile,
          label,
          sourceName: row.entry.path,
          archiveEntry
        });
        continue;
      }
      const plainFile = row.entry.plainFile;
      if (plainFile) {
        items.push({
          video: matchedVideo,
          file: plainFile,
          label,
          sourceName: row.entry.path
        });
      }
    }

    if (items.length === 0) {
      batchBlockingError = t("batch.mapAtLeastOne");
      return;
    }

    batchBlockingError = "";
    const result = await props.onUploadBatch(items);
    batchResult = result;
  }

  const filterActions = $derived<{ key: SeasonBatchMappingFilter; label: string; count: number }[]>([
    { key: "all", label: t("batch.filter.all"), count: batchSummary.total },
    { key: "pending", label: t("common.pending"), count: batchSummary.unassigned },
    { key: "mapped", label: t("batch.filter.mapped"), count: batchSummary.mapped },
    { key: "skipped", label: t("batch.filter.skipped"), count: batchSummary.skipped }
  ]);

  return {
    get t() {
      return t;
    },
    batchInputRef,
    get busy() {
      return busy;
    },
    get uploading() {
      return uploading;
    },
    get uploadingMessage() {
      return uploadingMessage;
    },
    get sourceMode() {
      return sourceMode;
    },
    get batchPreparing() {
      return batchPreparing;
    },
    get batchInputFiles() {
      return batchInputFiles;
    },
    get batchRawEntries() {
      return batchRawEntries;
    },
    get batchRows() {
      return batchRows;
    },
    get batchCandidates() {
      return batchCandidates;
    },
    get batchLanguagePreference() {
      return batchLanguagePreference;
    },
    setBatchLanguagePreference,
    get batchFormatPreference() {
      return batchFormatPreference;
    },
    setBatchFormatPreference,
    get batchLabel() {
      return batchLabel;
    },
    setBatchLabel,
    get batchBlockingError() {
      return batchBlockingError;
    },
    get batchNotices() {
      return batchNotices;
    },
    get batchResult() {
      return batchResult;
    },
    get batchFilter() {
      return batchFilter;
    },
    setBatchFilter,
    get subhdQuery() {
      return subhdQuery;
    },
    setSubhdQuery,
    get subhdSearching() {
      return subhdSearching;
    },
    get subhdResults() {
      return subhdResults;
    },
    get selectedSubhdSid() {
      return selectedSubhdSid;
    },
    setSelectedSubhdSid,
    get subhdCacheToken() {
      return subhdCacheToken;
    },
    get subhdPackName() {
      return subhdPackName;
    },
    get subhdTitlePage() {
      return subhdTitlePage;
    },
    get skipExisting() {
      return skipExisting;
    },
    setSkipExisting,
    get seasonPackEnabled() {
      return seasonPackEnabled;
    },
    get seasonPackProviders() {
      return seasonPackProviders;
    },
    get selectedProviderId() {
      return selectedProviderId;
    },
    get providerName() {
      return providerName;
    },
    switchSeasonProvider,
    get externalSearchLinks() {
      return externalSearchLinks;
    },
    get batchLanguageOptions() {
      return batchLanguageOptions;
    },
    get batchFormatOptions() {
      return batchFormatOptions;
    },
    get showBatchLanguageSelector() {
      return showBatchLanguageSelector;
    },
    get showBatchFormatSelector() {
      return showBatchFormatSelector;
    },
    get batchSummary() {
      return batchSummary;
    },
    get filteredBatchRows() {
      return filteredBatchRows;
    },
    get showMappingStep() {
      return showMappingStep;
    },
    get showSelectStep() {
      return showSelectStep;
    },
    get filterActions() {
      return filterActions;
    },
    onBatchFilesSelected,
    updateBatchRowSelection,
    backToSelectStep,
    switchSourceMode,
    searchSubHDSeason,
    prepareSelectedSubHDPack,
    submitSeasonBatch,
    get onComplete() {
      return props.onComplete;
    }
  };
}

export type SeasonBatchWorkspaceModel = ReturnType<typeof useSeasonBatchWorkspace>;
