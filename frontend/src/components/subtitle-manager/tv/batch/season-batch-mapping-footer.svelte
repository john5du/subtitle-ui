<script lang="ts">
  import { Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

  import type { BatchLanguagePreference } from "../../types";
  import { formatLanguageTypeLabel, formatSubtitleExtLabel, normalizeSubtitleFormat } from "../batch-utils";
  import type { SeasonBatchWorkspaceModel } from "./use-season-batch-workspace.svelte";

  type MappingFooterProps = Pick<
    SeasonBatchWorkspaceModel,
    | "t"
    | "busy"
    | "batchPreparing"
    | "batchRawEntries"
    | "showBatchLanguageSelector"
    | "batchLanguagePreference"
    | "setBatchLanguagePreference"
    | "batchLanguageOptions"
    | "showBatchFormatSelector"
    | "batchFormatPreference"
    | "setBatchFormatPreference"
    | "batchFormatOptions"
    | "batchLabel"
    | "setBatchLabel"
    | "batchSummary"
    | "sourceMode"
    | "subhdCacheToken"
    | "submitSeasonBatch"
    | "batchResult"
    | "onComplete"
  >;

  let {
    t,
    busy,
    batchPreparing,
    batchRawEntries,
    showBatchLanguageSelector,
    batchLanguagePreference,
    setBatchLanguagePreference,
    batchLanguageOptions,
    showBatchFormatSelector,
    batchFormatPreference,
    setBatchFormatPreference,
    batchFormatOptions,
    batchLabel,
    setBatchLabel,
    batchSummary,
    sourceMode,
    subhdCacheToken,
    submitSeasonBatch,
    batchResult,
    onComplete
  }: MappingFooterProps = $props();

  const languageItems = $derived(
    batchLanguageOptions.map((item) => ({ value: item, label: formatLanguageTypeLabel(item, t) }))
  );
  const formatItems = $derived(
    batchFormatOptions.map((ext) => ({ value: ext, label: formatSubtitleExtLabel(ext) }))
  );
</script>

<div class="shrink-0 border-t border-border bg-sidebar">
  <div class="mx-auto grid w-full max-w-6xl grid-cols-2 items-end gap-2 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:flex sm:flex-wrap sm:px-4 xl:gap-3 xl:px-6 xl:py-3">
    <div class="contents">
      {#if showBatchLanguageSelector}
        <div class="min-w-0 space-y-1.5 sm:w-[170px]">
          <p class="text-caption font-medium text-muted-foreground">{t("common.language")}</p>
          <Select
            value={batchLanguagePreference === "any" ? batchLanguageOptions[0] : batchLanguagePreference}
            onValueChange={(value) => setBatchLanguagePreference(value as BatchLanguagePreference)}
            disabled={Boolean(batchResult) || busy || batchPreparing || batchRawEntries.length === 0}
            items={languageItems}
          >
            <SelectTrigger size="sm" aria-label={t("common.language")}>
              <SelectValue placeholder={t("common.language")} />
            </SelectTrigger>
            <SelectContent>
              {#each batchLanguageOptions as item (item)}
                <SelectItem value={item} label={formatLanguageTypeLabel(item, t)}>{formatLanguageTypeLabel(item, t)}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>
      {/if}

      {#if showBatchFormatSelector}
        <div class="min-w-0 space-y-1.5 sm:w-[130px]">
          <p class="text-caption font-medium text-muted-foreground">{t("common.format")}</p>
          <Select
            value={batchFormatPreference === "any" ? batchFormatOptions[0] : batchFormatPreference}
            onValueChange={(value) => setBatchFormatPreference(normalizeSubtitleFormat(value))}
            disabled={Boolean(batchResult) || busy || batchPreparing || batchRawEntries.length === 0}
            items={formatItems}
          >
            <SelectTrigger size="sm" aria-label={t("common.format")}>
              <SelectValue placeholder={t("common.format")} />
            </SelectTrigger>
            <SelectContent>
              {#each batchFormatOptions as ext (ext)}
                <SelectItem value={ext} label={formatSubtitleExtLabel(ext)}>{formatSubtitleExtLabel(ext)}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>
      {/if}

      <div class="min-w-0 space-y-1.5 sm:w-[140px]">
        <p class="text-caption font-medium text-muted-foreground">{t("batch.label")}</p>
        <Input
          size="sm"
          aria-label={t("batch.label")}
          value={batchLabel}
          maxlength={32}
          placeholder="zh&en"
          class="w-full"
          disabled={Boolean(batchResult) || busy || batchPreparing}
          oninput={(event) => setBatchLabel(event.currentTarget.value)}
        />
      </div>
    </div>

    <div class="flex min-w-0 items-center justify-end gap-2 sm:ml-auto">
      {#if batchResult}
        <Button type="button" variant="outline" size="sm" class="px-2 max-sm:w-full sm:px-4" onclick={() => onComplete?.()}>
          {t("tv.workspaceSingle")}
        </Button>
      {:else}
        <Button
          type="button"
          size="sm"
          class="px-2 max-sm:h-auto max-sm:min-h-9 max-sm:w-full max-sm:whitespace-normal sm:px-4"
          disabled={busy || batchPreparing || batchSummary.mapped === 0 || (sourceMode === "provider" && !subhdCacheToken)}
          onclick={() => void submitSeasonBatch()}
        >
          {sourceMode === "provider" ? t("batch.subhd.installMapped") : t("common.upload")}
        </Button>
      {/if}
    </div>
  </div>
</div>
