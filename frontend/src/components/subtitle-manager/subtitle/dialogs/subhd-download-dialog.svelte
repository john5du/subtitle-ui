<script lang="ts">
  import { untrack } from "svelte";
  import { Download, ExternalLink, Search, CloudUpload } from "@lucide/svelte";

  import type {
    SubHDConfig,
    SubHDDownloadOptions,
    SubHDSearchPage,
    SubHDSearchResult,
    SubtitleProviderInfo,
    Video
  } from "@/lib/types";
  import { useI18n } from "@/lib/i18n";
  import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";
  import { secondaryProviderVersion } from "@/lib/subtitle-manager/media-metadata";
  import { buildSubtitleSearchLinks, buildSubtitleSearchLinksByKeyword } from "@/lib/subtitle-search";
  import { archiveMetaToEntries, type ZipSubtitleEntry } from "@/lib/subtitle-zip";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { Button, buttonVariants } from "@/components/ui/button";
  import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogFooter,
    DialogHeader
  } from "@/components/ui/dialog";
  import { DialogTitleWithHelp } from "@/components/ui/dialog-title-with-help";
  import { Input } from "@/components/ui/input";
  import { ScrollArea } from "@/components/ui/scroll-area";

  import { InlinePending, SpinnerIcon } from "../../shared/pending-state";
  import ArchiveEntryPickerDialog from "./archive-entry-picker-dialog.svelte";

  const DEFAULT_SUBHD_BASE = "https://subhd.tv";

  interface SubHDDownloadDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    video: Video | null;
    busy: boolean;
    downloading: boolean;
    onSearch: (
      video: Video,
      opts?: { query?: string; page?: number; providerId?: string; signal?: AbortSignal }
    ) => Promise<SubHDSearchPage>;
    onDownload: (video: Video, sid: string, options?: SubHDDownloadOptions) => Promise<boolean>;
    /** Optional keyword for external search links (defaults to video title/year). */
    searchKeyword?: string;
    /** Open local file picker as fallback (parent owns upload workflow). */
    onUploadLocal?: () => void;
    uploadLocalPending?: boolean;
    showExternalSearchLinks?: boolean;
  }

  let {
    open,
    onOpenChange,
    video,
    busy,
    downloading,
    onSearch,
    onDownload,
    searchKeyword,
    onUploadLocal,
    uploadLocalPending = false,
    showExternalSearchLinks = true
  }: SubHDDownloadDialogProps = $props();

  const i18n = useI18n();
  let query = $state("");
  let loading = $state(false);
  let error = $state("");
  let page = $state<SubHDSearchPage | null>(null);
  let activeSid = $state<string | null>(null);
  let subhdBase = $state(DEFAULT_SUBHD_BASE);
  let providers = $state<SubtitleProviderInfo[]>([]);
  let providerId = $state("subhd");
  let noProviders = $state(false);
  let entryPickerOpen = $state(false);
  let entryPickSid = $state("");
  let entryPickEntries = $state<ZipSubtitleEntry[]>([]);
  let selectedEntryId = $state("");
  let entryPickBusy = $state(false);

  function handleOpenChange(next: boolean) {
    if (!next && (downloading || entryPickBusy || activeSid !== null)) return;
    onOpenChange(next);
  }

  const externalLinks = $derived.by(() => {
    if (!showExternalSearchLinks) {
      return null;
    }
    const keyword = (searchKeyword || query || "").trim();
    if (keyword) {
      return buildSubtitleSearchLinksByKeyword(keyword);
    }
    if (video) {
      return buildSubtitleSearchLinks(video);
    }
    return null;
  });

  const showFallback = $derived(Boolean(onUploadLocal || externalLinks));
  const selectedProvider = $derived(providers.find((provider) => provider.id === providerId) ?? null);

  function detailHref(item: SubHDSearchResult) {
    if (item.pageUrl) {
      return item.pageUrl;
    }
    if (providerId === "subhd") {
      return `${subhdBase}/a/${encodeURIComponent(item.sid)}`;
    }
    return "";
  }

  const videoId = $derived(video?.id ?? "");
  let sessionGeneration = 0;
  let searchGeneration = 0;
  let searchAbortController: AbortController | null = null;

  function cancelActiveSearch() {
    searchGeneration += 1;
    searchAbortController?.abort();
    searchAbortController = null;
    loading = false;
  }

  async function runSearch(videoTarget: Video, nextQuery: string, targetProviderId = providerId) {
    cancelActiveSearch();
    const controller = new AbortController();
    searchAbortController = controller;
    const generation = ++searchGeneration;
    const activeSession = sessionGeneration;
    const isStale = () =>
      controller.signal.aborted ||
      generation !== searchGeneration ||
      activeSession !== sessionGeneration;

    loading = true;
    error = "";
    try {
      const result = await onSearch(videoTarget, {
        query: nextQuery.trim() || undefined,
        providerId: targetProviderId,
        signal: controller.signal
      });
      if (isStale()) {
        return;
      }
      page = {
        ...result,
        items: Array.isArray(result.items) ? result.items : []
      };
      if (result.query) {
        query = result.query;
      }
    } catch (err) {
      if (isStale() || (err instanceof DOMException && err.name === "AbortError")) {
        return;
      }
      page = null;
      const message = err instanceof Error ? err.message : String(err);
      if (/provider disabled/i.test(message)) {
        noProviders = true;
        error = "";
      } else {
        error = message;
      }
    } finally {
      if (generation === searchGeneration) {
        loading = false;
        if (searchAbortController === controller) {
          searchAbortController = null;
        }
      }
    }
  }

  $effect(() => {
    const isOpen = open;
    const currentVideoId = videoId;
    if (!isOpen || !currentVideoId) {
      sessionGeneration += 1;
      cancelActiveSearch();
      return;
    }
    const currentVideo = untrack(() => video);
    if (!currentVideo) {
      sessionGeneration += 1;
      cancelActiveSearch();
      return;
    }
    const activeSession = ++sessionGeneration;
    cancelActiveSearch();
    const initController = new AbortController();
    const isSessionStale = () => initController.signal.aborted || activeSession !== sessionGeneration;

    // Opening a search session resets its draft and starts the provider request.
    query = "";
    page = null;
    error = "";
    noProviders = false;
    loading = true;
    activeSid = null;
    entryPickerOpen = false;
    entryPickSid = "";
    entryPickEntries = [];
    selectedEntryId = "";
    void (async () => {
      const [providersResult, cfgResult] = await Promise.allSettled([
        requestPayload<{ items: SubtitleProviderInfo[] }>("/api/subtitles/providers", {
          signal: initController.signal
        }),
        requestPayload<SubHDConfig>("/api/config/subhd", {
          signal: initController.signal
        })
      ]);
      if (isSessionStale()) return;
      if (cfgResult.status === "fulfilled") {
        const cfg = cfgResult.value;
        const base = (cfg.baseUrl || cfg.defaultBaseUrl || DEFAULT_SUBHD_BASE).replace(/\/+$/, "");
        subhdBase = base || DEFAULT_SUBHD_BASE;
      } else {
        subhdBase = DEFAULT_SUBHD_BASE;
      }
      if (providersResult.status !== "fulfilled") {
        providers = [{ id: "subhd", name: "SubHD", enabled: true }];
      } else {
        const available = (providersResult.value.items || []).filter((provider) => provider.enabled);
        providers = available;
        if (available.length === 0) {
          noProviders = true;
          loading = false;
          return;
        }
      }
      const preferred =
        providers.find((provider) => provider.id === untrack(() => providerId)) ??
        providers.find((provider) => provider.id === "subhd") ??
        providers[0];
      providerId = preferred.id;
      await runSearch(currentVideo, "", preferred.id);
    })();
    return () => {
      sessionGeneration += 1;
      initController.abort();
      cancelActiveSearch();
    };
  });

  async function handleSearchSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!video || loading || busy || downloading) {
      return;
    }
    await runSearch(video, query, providerId);
  }

  async function switchProvider(nextProviderId: string) {
    if (!video || busy || downloading || nextProviderId === providerId) {
      return;
    }
    providerId = nextProviderId;
    page = null;
    error = "";
    activeSid = null;
    entryPickerOpen = false;
    entryPickSid = "";
    entryPickEntries = [];
    selectedEntryId = "";
    await runSearch(video, query, nextProviderId);
  }

  async function handleDownload(item: SubHDSearchResult, archiveEntry?: string) {
    if (!video || !item.installable || busy || downloading) {
      return;
    }
    const activeSession = sessionGeneration;
    activeSid = item.sid;
    try {
      const ok = await onDownload(video, item.sid, {
        providerId,
        ...(archiveEntry ? { archiveEntry } : {})
      });
      if (activeSession !== sessionGeneration) {
        return;
      }
      if (ok) {
        entryPickerOpen = false;
        onOpenChange(false);
      }
    } catch (err) {
      if (activeSession !== sessionGeneration) {
        return;
      }
      if (err instanceof ApiRequestError && err.code === "archive_multiple_entries" && err.entries?.length) {
        entryPickSid = item.sid;
        entryPickEntries = archiveMetaToEntries(err.entries, { idPrefix: "subhd-" });
        selectedEntryId = "";
        entryPickerOpen = true;
        return;
      }
      error = err instanceof Error ? err.message : String(err);
    } finally {
      if (activeSession === sessionGeneration) {
        activeSid = null;
      }
    }
  }

  async function confirmEntryPick() {
    if (!video || !entryPickSid) {
      return;
    }
    const entry = entryPickEntries.find((item) => item.id === selectedEntryId);
    if (!entry) {
      return;
    }
    const activeSession = sessionGeneration;
    entryPickBusy = true;
    try {
      const ok = await onDownload(video, entryPickSid, {
        providerId,
        archiveEntry: entry.archiveEntry || entry.path
      });
      if (activeSession !== sessionGeneration) {
        return;
      }
      if (ok) {
        entryPickerOpen = false;
        onOpenChange(false);
      }
    } catch (err) {
      if (activeSession !== sessionGeneration) {
        return;
      }
      error = err instanceof Error ? err.message : String(err);
    } finally {
      if (activeSession === sessionGeneration) {
        entryPickBusy = false;
      }
    }
  }

  const videoName = $derived(video?.title || video?.fileName || "");
  const locked = $derived(Boolean(busy || downloading || loading));
  const searchLocked = $derived(Boolean(locked || noProviders));
  const entryPickerFileName = $derived(
    entryPickSid ? `${selectedProvider?.name || "Subtitle"} ${entryPickSid}` : selectedProvider?.name || "Subtitle"
  );
</script>

<Dialog {open} onOpenChange={handleOpenChange}>
  <DialogContent size="md">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <Search class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp
            title={i18n.t("download.title")}
            help={i18n.t("download.description", { name: videoName })}
            class="pr-0"
          />
        </div>
      </div>
    </DialogHeader>

    <DialogBody class="gap-3 overflow-hidden px-0 pb-0 sm:px-0 sm:pb-0 [@media(max-height:30rem)]:overflow-y-auto">
      <div class="flex shrink-0 flex-wrap items-center gap-2 px-4 sm:px-6">
        <form class="flex w-full gap-2 [@media(max-height:30rem)]:flex-[1_1_17rem]" onsubmit={handleSearchSubmit}>
          <Input
            size="sm"
            value={query}
            oninput={(event) => (query = event.currentTarget.value)}
            aria-label={i18n.t("download.searchPlaceholder")}
            placeholder={i18n.t("download.searchPlaceholder")}
            disabled={searchLocked}
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            class="shrink-0 gap-1.5 px-3"
            disabled={searchLocked}
          >
            {#if loading}
              <SpinnerIcon class="h-3.5 w-3.5" />
            {:else}
              <Search class="h-3.5 w-3.5" />
            {/if}
            <span>{i18n.t("common.search")}</span>
          </Button>
        </form>

        {#if providers.length > 0}
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs text-muted-foreground">{i18n.t("download.source")}</span>
            {#each providers as provider (provider.id)}
              <button
                type="button"
                disabled={searchLocked}
                aria-pressed={providerId === provider.id}
                onclick={() => void switchProvider(provider.id)}
                class={cn(
                  "surface-transition focus-ring-inset inline-flex h-7 items-center rounded-full px-3 text-xs font-medium disabled:opacity-60",
                  providerId === provider.id
                    ? "bg-selection text-selection-foreground"
                    : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                )}
              >
                {provider.name}
              </button>
            {/each}
          </div>
        {/if}

        {#if page?.query}
          <div class="flex w-full flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span class="truncate">{i18n.t("download.queryUsed", { query: page.query })}</span>
            {#if page.total}
              <span class="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                {i18n.t("download.resultsTotal", { total: page.total })}
              </span>
            {/if}
          </div>
        {/if}

        {#if page?.warning}
          <div class="surface-status-warning w-full rounded-xl border px-3.5 py-2.5 text-xs">
            {page.warning === "html_layout_changed"
              ? i18n.t("download.warningHtmlLayout")
              : page.warning === "cards_unparsed"
                ? i18n.t("download.warningCardsUnparsed")
                : i18n.t("download.warningGeneric")}
          </div>
        {/if}
      </div>

      <div class="flex min-h-0 flex-1 flex-col overflow-hidden [@media(max-height:30rem)]:flex-none">
        {#if noProviders}
          <div class="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center sm:px-6">
            <p class="text-sm font-medium text-foreground">{i18n.t("download.noProvidersTitle")}</p>
            <p class="max-w-md text-xs leading-relaxed text-muted-foreground">
              {i18n.t("download.noProvidersHint")}
            </p>
          </div>
        {:else if loading && !page}
          <div class="flex flex-1 items-center justify-center">
            <InlinePending label={i18n.t("download.searching")} />
          </div>
        {:else if error}
          <div class="surface-status-destructive mx-4 overflow-y-auto wrap-anywhere rounded-xl border px-4 py-3 text-sm sm:mx-6">{error}</div>
        {:else if !page || page.items.length === 0}
          <p class="m-auto text-center text-sm text-muted-foreground">
            {i18n.t("common.noSubtitles")}
          </p>
        {:else}
          <ScrollArea class="min-h-0 flex-1 [@media(max-height:30rem)]:flex-none" viewportClass="[@media(max-height:30rem)]:overscroll-auto">
            <ul class="divide-y divide-border border-t border-border">
              {#each page.items as item (item.sid)}
                {const rowDownloading = $derived(downloading && activeSid === item.sid)}
                {const disabled = $derived(!item.installable || locked)}
                {const primaryLabel = $derived((item.title || item.version || item.sid || "").trim())}
                {const secondaryVersion = $derived(secondaryProviderVersion(item.title, item.version, item.sid))}
                <li
                  class={cn(
                    "surface-transition flex flex-col gap-2 px-4 py-2.5 hover:bg-surface-subtle sm:flex-row sm:gap-3 sm:py-3.5 sm:items-start sm:justify-between sm:px-6",
                    rowDownloading && "is-pending"
                  )}
                >
                  <div class="min-w-0 flex-1 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <p class="min-w-0 line-clamp-2 wrap-anywhere text-sm font-semibold text-foreground" title={primaryLabel}>
                        {primaryLabel}
                      </p>
                      {#if item.format}
                        <Badge variant="secondary" class="font-mono text-xs">
                          {item.format}
                        </Badge>
                      {/if}
                      {#if item.sourceTag}
                        <Badge variant="secondary">{item.sourceTag}</Badge>
                      {/if}
                      {#if !item.installable}
                        <Badge variant="warning">{i18n.t("download.notInstallable")}</Badge>
                      {/if}
                    </div>
                    {#if secondaryVersion}
                      <p class="line-clamp-2 wrap-anywhere text-xs text-muted-foreground" title={secondaryVersion}>
                        {i18n.t("download.version")}: {secondaryVersion}
                      </p>
                    {/if}
                    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                      {#if item.langs && item.langs.length > 0}
                        <span>
                          {i18n.t("download.langs")}: {item.langs.join(" / ")}
                        </span>
                      {/if}
                      {#if item.size}
                        <span class="font-mono">{item.size}</span>
                      {/if}
                      {#if item.downloads}
                        <span class="font-mono">
                          {i18n.t("download.downloads")}: {item.downloads}
                        </span>
                      {/if}
                      {#if item.publisher}
                        <span>{item.publisher}</span>
                      {/if}
                    </div>
                  </div>

                  <div class="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {#if detailHref(item)}
                      <a
                        href={detailHref(item)}
                        target="_blank"
                        rel="noreferrer"
                        class={cn(buttonVariants({ variant: "outline", size: "icon" }), "h-8 w-8")}
                        title={i18n.t("download.openOnProvider")}
                        aria-label={i18n.t("download.openOnProvider")}
                      >
                        <ExternalLink class="h-3.5 w-3.5" />
                      </a>
                    {/if}
                    <Button
                      type="button"
                      size="sm"
                      class="h-8 gap-1.5 px-3 text-xs"
                      disabled={disabled}
                      onclick={() => {
                        void handleDownload(item);
                      }}
                    >
                      {#if rowDownloading}
                        <SpinnerIcon class="h-3.5 w-3.5" />
                      {:else}
                        <Download class="h-3.5 w-3.5" />
                      {/if}
                      <span>{rowDownloading ? i18n.t("download.downloading") : i18n.t("download.action")}</span>
                    </Button>
                  </div>
                </li>
              {/each}
            </ul>
          </ScrollArea>
        {/if}
      </div>
    </DialogBody>

    {#if showFallback}
      <DialogFooter class="max-sm:flex-col max-sm:items-stretch sm:justify-between">
        <span class="shrink-0 text-xs font-medium text-muted-foreground">
          {i18n.t("download.fallbackSection")}
        </span>
        <div class="grid grid-cols-2 items-center gap-1.5 sm:flex sm:flex-wrap sm:justify-end sm:gap-2">
          {#if onUploadLocal}
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="col-span-2 h-8 gap-1.5 px-2.5 text-xs"
              disabled={locked}
              onclick={() => {
                onOpenChange(false);
                onUploadLocal();
              }}
            >
              {#if uploadLocalPending}
                <SpinnerIcon class="h-3.5 w-3.5" />
              {:else}
                <CloudUpload class="h-3.5 w-3.5" />
              {/if}
              <span>{i18n.t("download.uploadLocal")}</span>
            </Button>
          {/if}
          {#if externalLinks}
            <a
              href={externalLinks.subhd}
              target="_blank"
              rel="noreferrer"
              class={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-8 gap-1.5 px-1 text-center text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground max-sm:whitespace-normal sm:px-2.5"
              )}
            >
              <ExternalLink class="h-3.5 w-3.5" />
              <span>{i18n.t("download.openSubHDSearch")}</span>
            </a>
            <a
              href={externalLinks.zimuku}
              target="_blank"
              rel="noreferrer"
              class={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-8 gap-1.5 px-1 text-center text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground max-sm:whitespace-normal sm:px-2.5"
              )}
            >
              <ExternalLink class="h-3.5 w-3.5" />
              <span>{i18n.t("download.openZimuku")}</span>
            </a>
          {/if}
        </div>
      </DialogFooter>
    {/if}
  </DialogContent>
</Dialog>

<ArchiveEntryPickerDialog
  open={entryPickerOpen}
  onOpenChange={(next) => {
    if (!next && (entryPickBusy || downloading)) return;
    entryPickerOpen = next;
  }}
  mode="pick"
  zipPickFileName={entryPickerFileName}
  zipPickEntries={entryPickEntries}
  zipUploadLabel=""
  onZipUploadLabelChange={() => undefined}
  selectedZipEntryId={selectedEntryId}
  onSelectZipEntryId={(value) => (selectedEntryId = value)}
  onPreviewEntry={() => undefined}
  onConfirm={() => {
    void confirmEntryPick();
  }}
  busy={busy || entryPickBusy}
  uploading={entryPickBusy || downloading}
  zipLoading={false}
  hidePreview
/>
