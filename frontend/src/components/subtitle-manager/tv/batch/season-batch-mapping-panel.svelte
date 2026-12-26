<script lang="ts">
  import { ArrowLeft, CircleExclamationPoint, CircleCheck, Info } from "@lucide/svelte";

  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";

  import { summarizeBatchInputs } from "../batch-utils";
  import MappingRow from "./mapping-row.svelte";
  import type { SeasonBatchWorkspaceModel } from "./use-season-batch-workspace.svelte";
  import WorkspaceSection from "./workspace-section.svelte";

  type MappingPanelProps = Pick<
    SeasonBatchWorkspaceModel,
    | "t"
    | "busy"
    | "uploading"
    | "batchPreparing"
    | "sourceMode"
    | "subhdPackName"
    | "batchInputFiles"
    | "batchRawEntries"
    | "backToSelectStep"
    | "batchNotices"
    | "filterActions"
    | "batchFilter"
    | "setBatchFilter"
    | "batchRows"
    | "batchSummary"
    | "filteredBatchRows"
    | "batchCandidates"
    | "updateBatchRowSelection"
    | "batchResult"
  >;

  let {
    t,
    busy,
    uploading,
    batchPreparing,
    sourceMode,
    subhdPackName,
    batchInputFiles,
    batchRawEntries,
    backToSelectStep,
    batchNotices,
    filterActions,
    batchFilter,
    setBatchFilter,
    batchRows,
    batchSummary,
    filteredBatchRows,
    batchCandidates,
    updateBatchRowSelection,
    batchResult
  }: MappingPanelProps = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-2">
  <div class="min-w-0 flex-1 space-y-0.5 wrap-anywhere">
    <p class="text-sm font-semibold">{t("batch.mappingStepTitle")}</p>
    {#if sourceMode === "provider" && subhdPackName}
      <p class="text-xs text-muted-foreground">{subhdPackName}</p>
    {/if}
    {#if sourceMode === "local" && batchInputFiles.length > 0}
      <p class="text-xs text-muted-foreground">
        {summarizeBatchInputs(batchInputFiles, batchRawEntries.length, t)}
      </p>
    {/if}
  </div>
  <Button
    type="button"
    variant="outline"
    size="sm"
    class="h-8 gap-1.5 px-3 text-xs"
    disabled={busy || batchPreparing || uploading}
    onclick={backToSelectStep}
  >
    <ArrowLeft class="h-3.5 w-3.5" />
    <span>{t("batch.backToSelect")}</span>
  </Button>
</div>

{#if batchResult}
  <WorkspaceSection title={t("batch.resultsTitle")}>
    {#snippet icon()}
      {#if batchResult.errors.length}
        <CircleExclamationPoint class="h-4 w-4 text-warning" />
      {:else}
        <CircleCheck class="h-4 w-4 text-success" />
      {/if}
    {/snippet}
    <div role="status" class="space-y-4">
      <div class="surface-panel px-4 py-3 text-sm">
        {t("batch.result", {
          success: batchResult.success,
          total: batchResult.total,
          failed: batchResult.failed
        })}
      </div>
      {#if batchResult.errors.length > 0}
        <div class="space-y-2">
          <div class="flex items-center gap-2 text-sm font-semibold">
            <CircleExclamationPoint class="h-4 w-4" />
            {t("batch.resultErrorsTitle")}
          </div>
          <div class="space-y-2">
            {#each batchResult.errors as item, index (`${index}:${item}`)}
              <div class="surface-panel px-4 py-3 text-sm break-all">
                {item}
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  </WorkspaceSection>
{/if}

{#if batchNotices.length > 0}
  <div class="surface-panel px-4 py-3">
    <div class="flex items-start gap-3">
      <Info class="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div class="space-y-2 text-sm text-muted-foreground">
        {#each batchNotices as notice, index (`${index}:${notice}`)}
          <p>{notice}</p>
        {/each}
      </div>
    </div>
  </div>
{/if}

<div class="space-y-4">
  <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
    <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {#each filterActions as item (item.key)}
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={batchFilter === item.key}
          class={cn(
            "max-sm:px-2 max-sm:text-xs",
            batchFilter === item.key && "border-primary bg-selection text-selection-foreground hover:bg-selection"
          )}
          disabled={batchRows.length === 0}
          onclick={() => setBatchFilter(item.key)}
        >
          {item.label}
          <Badge
            variant={batchFilter === item.key ? "secondary" : "outline"}
            class={cn(
              "px-2 py-0 text-micro",
              batchFilter === item.key && "border-transparent bg-primary-foreground/10 text-current"
            )}
          >
            {item.count}
          </Badge>
        </Button>
      {/each}
    </div>
    {#if batchSummary.total > 0 && batchFilter !== "all"}
      <p class="font-mono text-xs text-muted-foreground tabular-nums">
        {filteredBatchRows.length}/{batchSummary.total}
      </p>
    {/if}
  </div>

  <div class={cn("space-y-3", batchPreparing && "is-pending")}>
    {#if filteredBatchRows.length > 0}
      {#each filteredBatchRows as row (row.id)}
        <MappingRow
          row={row}
          videos={batchCandidates}
          disabled={busy || batchPreparing || uploading || Boolean(batchResult)}
          {t}
          onSelectionChange={updateBatchRowSelection}
        />
      {/each}
    {:else}
      <div class="surface-panel px-6 py-10 text-center text-sm text-muted-foreground">
        {batchRows.length === 0 ? t("batch.empty") : t("batch.filterEmpty")}
      </div>
    {/if}
  </div>
</div>
