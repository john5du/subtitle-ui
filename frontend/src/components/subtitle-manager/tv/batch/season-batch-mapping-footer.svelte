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

<div class="shrink-0 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur-md sm:px-6">
  <div class="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      {#if showBatchLanguageSelector}
        <div class="space-y-1.5 sm:w-[170px]">
          <p class="text-caption font-medium text-muted-foreground">{t("common.language")}</p>
          <Select
            value={batchLanguagePreference === "any" ? batchLanguageOptions[0] : batchLanguagePreference}
            onValueChange={(value) => setBatchLanguagePreference(value as BatchLanguagePreference)}
            disabled={Boolean(batchResult) || busy || batchPreparing || batchRawEntries.length === 0}
            items={languageItems}
          >
            <SelectTrigger size="sm" class="w-full">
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
        <div class="space-y-1.5 sm:w-[130px]">
          <p class="text-caption font-medium text-muted-foreground">{t("common.format")}</p>
          <Select
            value={batchFormatPreference === "any" ? batchFormatOptions[0] : batchFormatPreference}
            onValueChange={(value) => setBatchFormatPreference(normalizeSubtitleFormat(value))}
            disabled={Boolean(batchResult) || busy || batchPreparing || batchRawEntries.length === 0}
            items={formatItems}
          >
            <SelectTrigger size="sm" class="w-full">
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

      <div class="space-y-1.5 sm:w-[140px]">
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

    <div class="flex items-center justify-end gap-2">
      {#if batchResult}
        <Button type="button" variant="outline" size="sm" class="h-9 px-4" onclick={() => onComplete?.()}>
          {t("tv.workspaceSingle")}
        </Button>
      {:else}
        <Button
          type="button"
          size="sm"
          class="h-9 px-4 shadow-sm"
          disabled={busy || batchPreparing || batchSummary.mapped === 0 || (sourceMode === "provider" && !subhdCacheToken)}
          onclick={() => void submitSeasonBatch()}
        >
          {sourceMode === "provider" ? t("batch.subhd.installMapped") : t("common.upload")}
        </Button>
      {/if}
    </div>
  </div>
</div>
