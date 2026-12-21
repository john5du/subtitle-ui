<script lang="ts">
  import { Download, ExternalLink, Search, CloudUpload } from "@lucide/svelte";

  import type { SubHDConfig, SubHDDownloadOptions, SubHDSearchPage, SubHDSearchResult, Video } from "@/lib/types";
  import { useI18n } from "@/lib/i18n";
  import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";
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

  import EmptyPanel from "../../shared/empty-panel.svelte";
  import { InlinePending, SpinnerIcon } from "../../shared/pending-state";
  import ArchiveEntryPickerDialog from "./archive-entry-picker-dialog.svelte";

  const DEFAULT_SUBHD_BASE = "https://subhd.tv";

  interface SubHDDownloadDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    video: Video | null;
    busy: boolean;
    downloading: boolean;
    onSearch: (video: Video, opts?: { query?: string; page?: number }) => Promise<SubHDSearchPage>;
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
  let dialogOpen = $state(false);
  let query = $state("");
  let loading = $state(false);
  let error = $state("");
  let page = $state<SubHDSearchPage | null>(null);
  let activeSid = $state<string | null>(null);
  let subhdBase = $state(DEFAULT_SUBHD_BASE);
  let entryPickerOpen = $state(false);
  let entryPickSid = $state("");
  let entryPickEntries = $state<ZipSubtitleEntry[]>([]);
  let selectedEntryId = $state("");
  let entryPickBusy = $state(false);

  $effect.pre(() => {
    dialogOpen = open;
  });

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    dialogOpen = open;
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

  async function runSearch(videoTarget: Video, nextQuery: string) {
    loading = true;
    error = "";
    try {
      const result = await onSearch(videoTarget, { query: nextQuery.trim() || undefined });
      page = {
        ...result,
        items: Array.isArray(result.items) ? result.items : []
      };
      if (result.query) {
        query = result.query;
      }
    } catch (err) {
      page = null;
      error = err instanceof Error ? err.message : String(err);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    const isOpen = open;
    const currentVideo = video;
    if (!isOpen || !currentVideo) {
      return;
    }
    let cancelled = false;
    // Opening a search session resets its draft and starts the provider request.
    query = "";
    page = null;
    error = "";
    activeSid = null;
    entryPickerOpen = false;
    entryPickSid = "";
    entryPickEntries = [];
    selectedEntryId = "";
    void (async () => {
      try {
        const cfg = await requestPayload<SubHDConfig>("/api/config/subhd");
        if (cancelled) return;
        const base = (cfg.baseUrl || cfg.defaultBaseUrl || DEFAULT_SUBHD_BASE).replace(/\/+$/, "");
        subhdBase = base || DEFAULT_SUBHD_BASE;
      } catch {
        if (!cancelled) subhdBase = DEFAULT_SUBHD_BASE;
      }
      if (cancelled) return;
      await runSearch(currentVideo, "");
    })();
    return () => {
      cancelled = true;
    };
  });

  async function handleSearchSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!video || loading || busy || downloading) {
      return;
    }
    await runSearch(video, query);
  }

  async function handleDownload(item: SubHDSearchResult, archiveEntry?: string) {
    if (!video || !item.installable || busy || downloading) {
      return;
    }
    activeSid = item.sid;
    try {
      const ok = await onDownload(video, item.sid, archiveEntry ? { archiveEntry } : undefined);
      if (ok) {
        entryPickerOpen = false;
        onOpenChange(false);
      }
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === "archive_multiple_entries" && err.entries?.length) {
        entryPickSid = item.sid;
        entryPickEntries = archiveMetaToEntries(err.entries, { idPrefix: "subhd-" });
        selectedEntryId = "";
        entryPickerOpen = true;
        return;
      }
      error = err instanceof Error ? err.message : String(err);
    } finally {
      activeSid = null;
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
    entryPickBusy = true;
    try {
      const ok = await onDownload(video, entryPickSid, { archiveEntry: entry.archiveEntry || entry.path });
      if (ok) {
        entryPickerOpen = false;
        onOpenChange(false);
      }
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    } finally {
      entryPickBusy = false;
    }
  }

  const videoName = $derived(video?.title || video?.fileName || "");
  const locked = $derived(Boolean(busy || downloading || loading));
  const entryPickerFileName = $derived(entryPickSid ? `SubHD ${entryPickSid}` : "SubHD");
</script>

<Dialog bind:open={dialogOpen} onOpenChange={handleOpenChange}>
  <DialogContent size="md">
    <DialogHeader>
      <div class="flex items-center gap-3 pr-10">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <Search class="h-4 w-4" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp
            title={i18n.t("download.title")}
            help={i18n.t("download.description", { name: videoName })}
            class="pr-0"
          />
        </div>
      </div>
    </DialogHeader>

    <DialogBody class="gap-3 overflow-hidden">
      <div class="shrink-0 space-y-2">
        <form class="flex gap-2" onsubmit={handleSearchSubmit}>
          <Input
            size="sm"
            value={query}
            oninput={(event) => (query = event.currentTarget.value)}
            placeholder={i18n.t("download.searchPlaceholder")}
            disabled={locked}
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            class="shrink-0 gap-1.5 px-3"
            disabled={locked}
          >
            {#if loading}
              <SpinnerIcon class="h-3.5 w-3.5" />
            {:else}
              <Search class="h-3.5 w-3.5" />
            {/if}
            <span>{i18n.t("common.search")}</span>
          </Button>
        </form>

        {#if page?.query}
          <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span class="truncate">{i18n.t("download.queryUsed", { query: page.query })}</span>
            {#if page.total}
              <span class="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                {i18n.t("download.resultsTotal", { total: page.total })}
              </span>
            {/if}
          </div>
        {/if}

        {#if page?.warning}
          <div class="surface-status-warning rounded-xl border px-3.5 py-2.5 text-xs">
            {page.warning === "html_layout_changed"
              ? i18n.t("download.warningHtmlLayout")
              : page.warning === "cards_unparsed"
                ? i18n.t("download.warningCardsUnparsed")
                : i18n.t("download.warningGeneric")}
          </div>
        {/if}
      </div>

      <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
        {#if loading && !page}
          <div class="surface-panel flex min-h-0 flex-1 items-center justify-center rounded-xl p-6">
            <InlinePending label={i18n.t("download.searching")} />
          </div>
        {:else if error}
          <div class="surface-status-destructive rounded-xl border px-4 py-3 text-sm">{error}</div>
        {:else if !page || page.items.length === 0}
          <EmptyPanel class="min-h-0 flex-1 rounded-xl px-4 py-10" padded={false}>
            {i18n.t("common.noSubtitles")}
          </EmptyPanel>
        {:else}
          <ScrollArea class="min-h-0 flex-1">
            <ul class="space-y-2.5 pr-3">
              {#each page.items as item (item.sid)}
                {const rowDownloading = $derived(downloading && activeSid === item.sid)}
                {const disabled = $derived(!item.installable || locked)}
                <li
                  class={cn(
                    "surface-panel surface-transition flex flex-col gap-3 rounded-xl p-3.5 hover:border-border/90 hover:bg-card/95 sm:flex-row sm:items-start sm:justify-between",
                    rowDownloading && "is-pending"
                  )}
                >
                  <div class="min-w-0 flex-1 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <p class="min-w-0 truncate text-sm font-semibold text-foreground" title={item.title || item.version}>
                        {item.title || item.version || item.sid}
                      </p>
                      {#if item.format}
                        <Badge variant="secondary" class="font-mono text-[11px] uppercase">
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
                    {#if item.version && item.version !== item.title}
                      <p class="line-clamp-2 text-xs text-muted-foreground" title={item.version}>
                        {i18n.t("download.version")}: {item.version}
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

                  <div class="flex shrink-0 flex-wrap items-center gap-1.5">
                    <a
                      href={`${subhdBase}/a/${encodeURIComponent(item.sid)}`}
                      target="_blank"
                      rel="noreferrer"
                      class={cn(buttonVariants({ variant: "outline", size: "icon" }), "h-8 w-8")}
                      title={i18n.t("download.openOnSubHD")}
                      aria-label={i18n.t("download.openOnSubHD")}
                    >
                      <ExternalLink class="h-3.5 w-3.5" />
                    </a>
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
      <DialogFooter class="sm:justify-between">
        <span class="text-xs font-medium text-muted-foreground">
          {i18n.t("download.fallbackSection")}
        </span>
        <div class="flex flex-wrap items-center gap-2">
          {#if onUploadLocal}
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="h-8 gap-1.5 px-2.5 text-xs"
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
                "h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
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
                "h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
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
  onOpenChange={(next) => (entryPickerOpen = next)}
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
