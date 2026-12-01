import { Download, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { InlinePending, PanelLoadingOverlay, SpinnerIcon } from "../../shared/pending-state";
import { SeasonBatchMappingBody, SeasonBatchMappingFooter } from "./season-batch-mapping-panel";
import { SeasonBatchSourcePanel } from "./season-batch-source-panel";
import type { TvSeasonBatchUploadWorkspaceProps } from "./types";
import { useSeasonBatchWorkspace } from "./use-season-batch-workspace";

export type { TvSeasonBatchUploadWorkspaceProps } from "./types";

export function TvSeasonBatchUploadWorkspace(props: TvSeasonBatchUploadWorkspaceProps) {
  const { className, ...hookProps } = props;
  const model = useSeasonBatchWorkspace(hookProps);
  const {
    t,
    batchInputRef,
    busy,
    uploading,
    uploadingMessage,
    batchPreparing,
    subhdSearching,
    batchBlockingError,
    showSelectStep,
    showMappingStep,
    sourceMode,
    selectedSubhdSid,
    subhdResults,
    prepareSelectedSubHDPack
  } = model;

  const selectedPack = subhdResults.find((item) => item.sid === selectedSubhdSid) ?? null;

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col bg-background", className)}>
      <input
        ref={batchInputRef}
        type="file"
        accept=".zip,.7z,.rar,.srt,.ass,.ssa,.vtt,.sub"
        multiple
        className="hidden"
        onChange={(event) => {
          void model.onBatchFilesSelected(event);
        }}
      />

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-6">
            {batchPreparing || uploading || subhdSearching ? (
              <div className="flex flex-wrap items-center gap-2">
                {batchPreparing ? <InlinePending label={t("batch.preparing")} /> : null}
                {subhdSearching ? <InlinePending label={t("batch.subhd.searching")} /> : null}
                {uploading ? <InlinePending label={uploadingMessage || t("batch.uploadingMapped")} /> : null}
              </div>
            ) : null}

            {batchBlockingError ? (
              <div className="surface-status-destructive rounded-lg border px-4 py-3">
                <div className="flex items-start gap-3">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="text-sm">{batchBlockingError}</p>
                </div>
              </div>
            ) : null}

            {showSelectStep ? <SeasonBatchSourcePanel {...model} /> : null}
            {showMappingStep ? <SeasonBatchMappingBody {...model} /> : null}
          </div>
        </div>

        {batchPreparing ? <PanelLoadingOverlay label={t("batch.preparing")} /> : null}
      </div>

      {showSelectStep && sourceMode === "subhd" ? (
        <div className="shrink-0 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 truncate text-xs text-muted-foreground">
              {selectedPack ? selectedPack.version || selectedPack.title || selectedPack.sid : t("batch.subhd.selectResult")}
            </p>
            <Button
              type="button"
              size="sm"
              className="h-9 gap-2 px-4 shadow-sm"
              disabled={!selectedSubhdSid || busy || batchPreparing || uploading || subhdSearching}
              onClick={() => void prepareSelectedSubHDPack()}
            >
              {batchPreparing ? <SpinnerIcon className="h-4 w-4" /> : <Download className="h-4 w-4" />}
              <span>{t("batch.subhd.prepare")}</span>
            </Button>
          </div>
        </div>
      ) : null}

      {showMappingStep ? <SeasonBatchMappingFooter {...model} /> : null}
    </div>
  );
}
