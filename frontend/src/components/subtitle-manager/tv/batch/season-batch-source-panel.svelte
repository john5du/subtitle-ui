<script lang="ts">
  import { ExternalLink, Globe, Search, CloudUpload } from "@lucide/svelte";

  import { secondaryProviderVersion } from "@/lib/subtitle-manager/media-metadata";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { buttonVariants, Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";

  import { SpinnerIcon } from "../../shared/pending-state";
  import type { SeasonBatchWorkspaceModel } from "./use-season-batch-workspace.svelte";

  type SourcePanelProps = Pick<
    SeasonBatchWorkspaceModel,
    | "t"
    | "busy"
    | "uploading"
    | "batchPreparing"
    | "seasonPackEnabled"
    | "seasonPackProviders"
    | "selectedProviderId"
    | "switchSeasonProvider"
    | "sourceMode"
    | "switchSourceMode"
    | "subhdQuery"
    | "setSubhdQuery"
    | "subhdSearching"
    | "searchSubHDSeason"
    | "skipExisting"
    | "setSkipExisting"
    | "subhdTitlePage"
    | "batchNotices"
    | "subhdResults"
    | "selectedSubhdSid"
    | "setSelectedSubhdSid"
    | "externalSearchLinks"
    | "batchInputRef"
  >;

  let {
    t,
    busy,
    uploading,
    batchPreparing,
    seasonPackEnabled,
    seasonPackProviders,
    selectedProviderId,
    switchSeasonProvider,
    sourceMode,
    switchSourceMode,
    subhdQuery,
    setSubhdQuery,
    subhdSearching,
    searchSubHDSeason,
    skipExisting,
    setSkipExisting,
    subhdTitlePage,
    batchNotices,
    subhdResults,
    selectedSubhdSid,
    setSelectedSubhdSid,
    externalSearchLinks,
    batchInputRef
  }: SourcePanelProps = $props();
</script>

<div class="space-y-5">
  {#if seasonPackEnabled}
    <div class="flex flex-wrap items-center gap-2">
      {#each seasonPackProviders as provider (provider.id)}
        <button
          type="button"
          disabled={busy || batchPreparing || uploading}
          aria-pressed={sourceMode === "provider" && selectedProviderId === provider.id}
          onclick={() => {
            if (sourceMode === "provider") {
              switchSeasonProvider(provider.id);
            } else {
              switchSeasonProvider(provider.id);
              switchSourceMode("provider");
            }
          }}
          class={cn(
            "surface-transition focus-ring-inset inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs max-sm:grow sm:gap-2 sm:px-4 sm:text-sm font-medium disabled:cursor-not-allowed disabled:opacity-55",
            sourceMode === "provider" && selectedProviderId === provider.id
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-card text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
          )}
        >
          <Globe class="h-4 w-4" aria-hidden="true" />
          <span>{provider.name}</span>
        </button>
      {/each}
      <button
        type="button"
        disabled={busy || batchPreparing || uploading}
        aria-pressed={sourceMode === "local"}
        onclick={() => switchSourceMode("local")}
        class={cn(
          "surface-transition focus-ring-inset inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs max-sm:grow sm:gap-2 sm:px-4 sm:text-sm font-medium disabled:cursor-not-allowed disabled:opacity-55",
          sourceMode === "local"
            ? "bg-primary text-primary-foreground"
            : "border border-border bg-card text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
        )}
      >
        <CloudUpload class="h-4 w-4" aria-hidden="true" />
        <span>{t("batch.source.localFallback")}</span>
      </button>
    </div>
  {/if}

  {#if sourceMode === "provider"}
    <div class="space-y-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="flex min-w-0 flex-1 gap-2">
          <Input
            size="sm"
            value={subhdQuery}
            oninput={(event) => setSubhdQuery(event.currentTarget.value)}
            onkeydown={(event) => {
              if (event.key === "Enter" && !busy && !batchPreparing && !uploading && !subhdSearching) {
                event.preventDefault();
                void searchSubHDSeason();
              }
            }}
            aria-label={t("batch.subhd.queryPlaceholder")}
            placeholder={t("batch.subhd.queryPlaceholder")}
            disabled={busy || batchPreparing || uploading || subhdSearching}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="h-9 shrink-0 gap-1.5 px-3.5"
            disabled={busy || batchPreparing || uploading || subhdSearching}
            onclick={() => void searchSubHDSeason()}
          >
            {#if subhdSearching}
              <SpinnerIcon class="h-4 w-4" />
            {:else}
              <Search class="h-4 w-4" />
            {/if}
            <span>{subhdSearching ? t("batch.subhd.searching") : t("common.search")}</span>
          </Button>
        </div>

        <label class="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={skipExisting}
            disabled={busy || batchPreparing || uploading}
            onchange={(event) => setSkipExisting(event.currentTarget.checked)}
            class="h-4 w-4 accent-primary"
          />
          <span>{t("batch.subhd.skipExisting")}</span>
        </label>
      </div>

      {#if selectedProviderId === "assrt"}
        <p class="text-xs text-muted-foreground">{t("batch.assrt.candidatesHint")}</p>
      {/if}

      {#if subhdTitlePage.doubanId}
        <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            {t("batch.subhd.titlePage", {
              title: subhdTitlePage.title || "-",
              id: subhdTitlePage.doubanId
            })}
          </span>
          {#if subhdTitlePage.url}
            <a
              class="underline underline-offset-2 hover:text-primary"
              href={`https://subhd.tv${subhdTitlePage.url.startsWith("/") ? subhdTitlePage.url : `/${subhdTitlePage.url}`}`}
              target="_blank"
              rel="noreferrer"
            >
              {subhdTitlePage.url}
            </a>
          {/if}
        </p>
      {/if}

      {#if batchNotices.length > 0}
        <div class="space-y-1 text-sm text-muted-foreground">
          {#each batchNotices as notice, index (`${index}:${notice}`)}
            <p>{notice}</p>
          {/each}
        </div>
      {/if}

      {#if subhdResults.length > 0}
        <div class="space-y-2.5">
          {#each subhdResults.slice(0, 20) as item (item.sid)}
            {const primaryLabel = $derived((item.title || item.version || item.sid || "").trim())}
            {const secondaryVersion = $derived(secondaryProviderVersion(item.title, item.version, item.sid))}
            <div class="flex items-center gap-2">
              <button
                type="button"
                disabled={!item.installable || busy || batchPreparing || uploading}
                aria-pressed={selectedSubhdSid === item.sid}
                onclick={() => setSelectedSubhdSid(item.sid)}
                class={cn(
                  "surface-transition flex min-w-0 flex-1 flex-col gap-1.5 rounded-card border px-4 py-3 text-left text-sm disabled:cursor-not-allowed",
                  selectedSubhdSid === item.sid
                    ? "border-input bg-selection text-selection-foreground"
                    : "border-border bg-card hover:bg-surface-subtle",
                  !item.installable && "opacity-55"
                )}
              >
                <div class="flex flex-wrap items-center gap-2">
                  {#if selectedProviderId === "subhd" || item.packCandidate || (item.fileCount ?? 0) > 1}
                    <Badge variant="secondary">{t("batch.subhd.packBadge")}</Badge>
                  {:else}
                    <Badge variant="secondary">{t("batch.packCandidateBadge")}</Badge>
                  {/if}
                  <span class="order-first w-full min-w-0 wrap-anywhere font-semibold text-foreground sm:order-none sm:w-auto">{primaryLabel}</span>
                  {#if item.format}
                    <Badge variant="outline" class="font-mono text-xs">{item.format}</Badge>
                  {/if}
                  {#if !item.installable}
                    <Badge variant="secondary">{t("download.notInstallable")}</Badge>
                  {/if}
                </div>
                {#if secondaryVersion}
                  <p class="line-clamp-2 wrap-anywhere text-xs text-muted-foreground">{secondaryVersion}</p>
                {/if}
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {#if item.langs && item.langs.length > 0}
                    <span>{item.langs.join(" / ")}</span>
                  {/if}
                  {#if item.fileCount && item.fileCount > 1}
                    <span>{t("batch.packFiles", { count: item.fileCount })}</span>
                  {/if}
                  {#if item.downloads}
                    <span>
                      {t("download.downloads")}: {item.downloads}
                    </span>
                  {/if}
                </div>
              </button>
              {#if item.pageUrl}
                <a
                  href={item.pageUrl}
                  target="_blank"
                  rel="noreferrer"
                  class={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-9 shrink-0")}
                  title={t("download.openOnProvider")}
                  aria-label={t("download.openOnProvider")}
                >
                  <ExternalLink class="h-3.5 w-3.5" />
                </a>
              {/if}
            </div>
          {/each}
        </div>
      {/if}

      {#if !subhdSearching && subhdResults.length === 0 && (batchNotices.length > 0 || subhdTitlePage.message)}
        <div class="flex flex-wrap gap-2 pt-1">
          <a
            href={externalSearchLinks.subhd}
            target="_blank"
            rel="noreferrer"
            class={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 gap-1.5 px-3 text-xs")}
          >
            <ExternalLink class="h-3.5 w-3.5" />
            <span>{t("download.openSubHDSearch")}</span>
          </a>
          <a
            href={externalSearchLinks.zimuku}
            target="_blank"
            rel="noreferrer"
            class={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 gap-1.5 px-3 text-xs")}
          >
            <ExternalLink class="h-3.5 w-3.5" />
            <span>{t("download.openZimuku")}</span>
          </a>
        </div>
      {/if}
    </div>
  {:else}
    <div class="surface-panel flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <p class="max-w-sm text-sm leading-relaxed text-muted-foreground">{t("batch.selectFilesHint")}</p>
      <Button
        type="button"
        size="sm"
        class="h-9 gap-2 px-4"
        disabled={busy || batchPreparing}
        onclick={() => batchInputRef.current?.click()}
      >
        <CloudUpload class="h-4 w-4" />
        <span>{t("batch.selectFiles")}</span>
      </Button>
      {#if batchNotices.length > 0}
        <div class="space-y-1 text-xs text-muted-foreground">
          {#each batchNotices as notice, index (`${index}:${notice}`)}
            <p>{notice}</p>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
