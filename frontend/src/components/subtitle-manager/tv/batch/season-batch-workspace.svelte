<script lang="ts">
  import { Download, TriangleExclamationPoint } from "@lucide/svelte";

  import { cn } from "@/lib/utils";
  import { Button } from "@/components/ui/button";

  import { InlinePending, PanelLoadingOverlay, SpinnerIcon } from "../../shared/pending-state";
  import SeasonBatchMappingFooter from "./season-batch-mapping-footer.svelte";
  import SeasonBatchMappingBody from "./season-batch-mapping-panel.svelte";
  import SeasonBatchSourcePanel from "./season-batch-source-panel.svelte";
  import type { TvSeasonBatchUploadWorkspaceProps as TvSeasonBatchUploadWorkspacePropsType } from "./types";
  import { useSeasonBatchWorkspace } from "./use-season-batch-workspace.svelte";

  export type TvSeasonBatchUploadWorkspaceProps = TvSeasonBatchUploadWorkspacePropsType;

  let {
    className,
    busy,
    uploading,
    uploadingMessage,
    onLoadBatchCandidates,
    onUploadBatch,
    selectedSeries = null,
    selectedSeason = "",
    seasonVideos = [],
    onSearchSubHDSeasonPacks,
    onPrepareSubHDSeason,
    onInstallSubHDSeason,
    onComplete,
    autoSearchOnMount = false
  }: TvSeasonBatchUploadWorkspaceProps = $props();

  const model = useSeasonBatchWorkspace({
    get busy() {
      return busy;
    },
    get uploading() {
      return uploading;
    },
    get uploadingMessage() {
      return uploadingMessage;
    },
    get onLoadBatchCandidates() {
      return onLoadBatchCandidates;
    },
    get onUploadBatch() {
      return onUploadBatch;
    },
    get selectedSeries() {
      return selectedSeries;
    },
    get selectedSeason() {
      return selectedSeason;
    },
    get seasonVideos() {
      return seasonVideos;
    },
    get onSearchSubHDSeasonPacks() {
      return onSearchSubHDSeasonPacks;
    },
    get onPrepareSubHDSeason() {
      return onPrepareSubHDSeason;
    },
    get onInstallSubHDSeason() {
      return onInstallSubHDSeason;
    },
    get onComplete() {
      return onComplete;
    },
    get autoSearchOnMount() {
      return autoSearchOnMount;
    }
  });

  let batchInputEl = $state<HTMLInputElement | null>(null);
  $effect(() => {
    model.batchInputRef.current = batchInputEl;
  });

  const selectedPack = $derived(
    model.subhdResults.find((item) => item.sid === model.selectedSubhdSid) ?? null
  );
</script>

<div class={cn("flex min-h-0 flex-1 flex-col bg-background", className)}>
  <input
    bind:this={batchInputEl}
    type="file"
    accept=".zip,.7z,.rar,.srt,.ass,.ssa,.vtt,.sub"
    multiple
    class="hidden"
    onchange={(event) => {
      void model.onBatchFilesSelected(event);
    }}
  />

  <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto w-full max-w-6xl space-y-3 px-3 py-3 sm:px-4 xl:space-y-5 xl:px-6 xl:py-6">
        {#if model.batchPreparing || model.uploading || model.subhdSearching}
          <div class="flex flex-wrap items-center gap-2">
            {#if model.batchPreparing}
              <InlinePending label={model.t("batch.preparing")} />
            {/if}
            {#if model.subhdSearching}
              <InlinePending label={model.t("batch.subhd.searching")} />
            {/if}
            {#if model.uploading}
              <InlinePending label={model.uploadingMessage || model.t("batch.uploadingMapped")} />
            {/if}
          </div>
        {/if}

        {#if model.batchBlockingError}
          <div class="surface-status-destructive rounded-lg border px-4 py-3">
            <div class="flex items-start gap-3">
              <TriangleExclamationPoint class="mt-0.5 h-4 w-4 shrink-0" />
              <p class="text-sm">{model.batchBlockingError}</p>
            </div>
          </div>
        {/if}

        {#if model.showSelectStep}
          <SeasonBatchSourcePanel
            t={model.t}
            busy={model.busy}
            uploading={model.uploading}
            batchPreparing={model.batchPreparing}
            seasonPackEnabled={model.seasonPackEnabled}
            seasonPackProviders={model.seasonPackProviders}
            selectedProviderId={model.selectedProviderId}
            switchSeasonProvider={model.switchSeasonProvider}
            sourceMode={model.sourceMode}
            switchSourceMode={model.switchSourceMode}
            subhdQuery={model.subhdQuery}
            setSubhdQuery={model.setSubhdQuery}
            subhdSearching={model.subhdSearching}
            searchSubHDSeason={model.searchSubHDSeason}
            skipExisting={model.skipExisting}
            setSkipExisting={model.setSkipExisting}
            subhdTitlePage={model.subhdTitlePage}
            batchNotices={model.batchNotices}
            subhdResults={model.subhdResults}
            selectedSubhdSid={model.selectedSubhdSid}
            setSelectedSubhdSid={model.setSelectedSubhdSid}
            externalSearchLinks={model.externalSearchLinks}
            batchInputRef={model.batchInputRef}
          />
        {/if}
        {#if model.showMappingStep}
          <SeasonBatchMappingBody
            t={model.t}
            busy={model.busy}
            uploading={model.uploading}
            batchPreparing={model.batchPreparing}
            sourceMode={model.sourceMode}
            subhdPackName={model.subhdPackName}
            batchInputFiles={model.batchInputFiles}
            batchRawEntries={model.batchRawEntries}
            backToSelectStep={model.backToSelectStep}
            batchNotices={model.batchNotices}
            filterActions={model.filterActions}
            batchFilter={model.batchFilter}
            setBatchFilter={model.setBatchFilter}
            batchRows={model.batchRows}
            batchSummary={model.batchSummary}
            filteredBatchRows={model.filteredBatchRows}
            batchCandidates={model.batchCandidates}
            updateBatchRowSelection={model.updateBatchRowSelection}
            batchResult={model.batchResult}
          />
        {/if}
      </div>
    </div>

    {#if model.batchPreparing}
      <PanelLoadingOverlay label={model.t("batch.preparing")} />
    {/if}
  </div>

  {#if model.showSelectStep && model.sourceMode === "provider"}
    <div class="shrink-0 border-t border-border bg-sidebar">
      <div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 xl:gap-3 xl:px-6 xl:py-3">
        <p class="min-w-0 truncate text-xs text-muted-foreground" title={selectedPack?.version || selectedPack?.title}>
          {selectedPack ? selectedPack.version || selectedPack.title || selectedPack.sid : model.t("batch.subhd.selectResult")}
        </p>
        <Button
          type="button"
          size="sm"
          class="shrink-0 gap-2 px-4"
          disabled={!model.selectedSubhdSid || model.busy || model.batchPreparing || model.uploading || model.subhdSearching}
          onclick={() => void model.prepareSelectedSubHDPack()}
        >
          {#if model.batchPreparing}
            <SpinnerIcon class="h-4 w-4" />
          {:else}
            <Download class="h-4 w-4" />
          {/if}
          <span>{model.t("batch.subhd.prepare")}</span>
        </Button>
      </div>
    </div>
  {/if}

  {#if model.showMappingStep}
    <SeasonBatchMappingFooter
      t={model.t}
      busy={model.busy}
      batchPreparing={model.batchPreparing}
      batchRawEntries={model.batchRawEntries}
      showBatchLanguageSelector={model.showBatchLanguageSelector}
      batchLanguagePreference={model.batchLanguagePreference}
      setBatchLanguagePreference={model.setBatchLanguagePreference}
      batchLanguageOptions={model.batchLanguageOptions}
      showBatchFormatSelector={model.showBatchFormatSelector}
      batchFormatPreference={model.batchFormatPreference}
      setBatchFormatPreference={model.setBatchFormatPreference}
      batchFormatOptions={model.batchFormatOptions}
      batchLabel={model.batchLabel}
      setBatchLabel={model.setBatchLabel}
      batchSummary={model.batchSummary}
      sourceMode={model.sourceMode}
      subhdCacheToken={model.subhdCacheToken}
      submitSeasonBatch={model.submitSeasonBatch}
      batchResult={model.batchResult}
      onComplete={model.onComplete}
    />
  {/if}
</div>
