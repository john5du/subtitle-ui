<script module lang="ts">
  import { rowActionIconClassName } from "@/components/ui/control-sizes";
  import type { Subtitle } from "@/lib/types";
  import type { SubtitleWorkspaceProps } from "../types";
  import type { SubtitleFileWorkflow } from "./use-subtitle-file-workflow.svelte.ts";

  // The widest set of available actions sets the column for every track in the list.
  export const trackListClassName = "@container/tracks grid grid-cols-[minmax(0,1fr)_fit-content(58%)] gap-y-2 xl:gap-y-3";

  interface SubtitleTrackCardProps extends Pick<SubtitleWorkspaceProps, "busy" | "subtitleAction" | "formatTime"> {
    subtitle: Subtitle;
    workflow: SubtitleFileWorkflow;
  }
</script>

<script lang="ts">
  import { Captions, Clock, Eye, FileCode, Languages, Pencil, Trash } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { subtitleLanguageDisplayText } from "@/lib/subtitle-language";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";

  import RowActionsMenu from "../shared/row-actions-menu.svelte";
  import { SpinnerIcon } from "../shared/pending-state";
  import DeleteSubtitleDialog from "./dialogs/delete-subtitle-dialog.svelte";
  import SubtitleSourceDetailButton from "./source-detail-button.svelte";
  import { formatSubtitleSourceLabel } from "./source-utils";
  import {
    ACCEPTED_SUBTITLE_UPLOAD_TYPES,
    formatSubtitleSize,
    isSRTSubtitle,
    isTimingOffsetSupported
  } from "./file-guards";

  let { subtitle, busy, subtitleAction, formatTime, workflow }: SubtitleTrackCardProps = $props();

  const i18n = useI18n();
  const actionClass = "gap-1.5 px-3 text-xs sm:h-8";
  let replaceInputEl = $state<HTMLInputElement | null>(null);

  const replacePending = $derived(subtitleAction?.kind === "replace" && subtitleAction.subtitleId === subtitle.id);
  const convertPending = $derived(subtitleAction?.kind === "convert" && subtitleAction.subtitleId === subtitle.id);
  const offsetPending = $derived(subtitleAction?.kind === "offset" && subtitleAction.subtitleId === subtitle.id);
  const deletePending = $derived(subtitleAction?.kind === "delete" && subtitleAction.subtitleId === subtitle.id);
  const rowBusy = $derived(replacePending || convertPending || offsetPending || deletePending);
  const sourceText = $derived.by(() => formatSubtitleSourceLabel(subtitle, i18n.t));
  const moreItems = $derived([
    {
      icon: Clock,
      available: isTimingOffsetSupported(subtitle),
      pending: offsetPending,
      label: offsetPending ? i18n.t("timing.offsetting") : i18n.t("timing.offset"),
      disabled: busy || rowBusy,
      onSelect: () => workflow.setPendingOffsetSubtitle(subtitle)
    },
    {
      icon: FileCode,
      available: isSRTSubtitle(subtitle),
      pending: convertPending,
      label: convertPending ? i18n.t("conversion.converting") : i18n.t("conversion.convertToAss"),
      disabled: busy || rowBusy,
      onSelect: () => workflow.setPendingConvertSubtitle(subtitle)
    },
    {
      icon: Trash,
      available: true,
      pending: deletePending,
      label: deletePending ? i18n.t("common.deleting") : i18n.t("common.delete"),
      destructive: true,
      disabled: busy || rowBusy,
      onSelect: () => workflow.setDeleteDialogSubtitleId(subtitle.id)
    }
  ].filter((action) => action.available));
</script>

<article
  aria-busy={rowBusy || undefined}
  class={cn(
    "surface-panel surface-transition col-span-full min-w-0 p-2.5 hover:border-input/80 sm:p-3 xl:p-4 @min-[60rem]/tracks:grid @min-[60rem]/tracks:grid-cols-subgrid @min-[60rem]/tracks:items-center @min-[60rem]/tracks:gap-x-6",
    rowBusy && "is-pending"
  )}
>
  <div class="min-w-0 space-y-1.5 xl:space-y-2">
    <div class="flex min-w-0 items-start gap-3">
      <div class="flex min-w-0 flex-1 items-start gap-2.5">
        <Captions class="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p
          class="min-w-0 flex-1 wrap-anywhere text-sm font-medium leading-snug text-foreground"
          title={subtitle.fileName || undefined}
        >
          {subtitle.fileName}
        </p>
      </div>
      <Badge variant="secondary" class="shrink-0 font-mono text-xs">
        {subtitle.format || "-"}
      </Badge>
    </div>

    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground xl:gap-x-4 xl:gap-y-1.5 xl:pl-6">
      <span class="inline-flex items-center gap-1.5 font-medium text-foreground" title={subtitle.language || undefined}>
        <Languages class="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        {subtitleLanguageDisplayText(subtitle.language, i18n.t)}
      </span>
      <div class="flex min-w-0 items-center gap-1">
        <span class="min-w-0 truncate" title={sourceText}>
          {sourceText}
        </span>
        <SubtitleSourceDetailButton subtitle={subtitle} sourceLabel={sourceText} />
      </div>
      <span class="font-mono tabular-nums">{formatSubtitleSize(subtitle.size)}</span>
      <span class="font-mono tabular-nums">{formatTime(subtitle.modTime)}</span>
    </div>
  </div>

  <div class="mt-2 flex min-w-0 flex-wrap items-center gap-1.5 border-t border-border/70 pt-2 xl:mt-3.5 xl:gap-2 xl:pt-3 @min-[60rem]/tracks:mt-0 @min-[60rem]/tracks:border-t-0 @min-[60rem]/tracks:pt-0">
    <input
      bind:this={replaceInputEl}
      type="file"
      accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
      class="hidden"
      tabindex={-1}
      aria-hidden="true"
      onchange={(event) => void workflow.onReplaceFilePicked(subtitle, event)}
    />

    <Button
      type="button"
      variant="outline"
      size="sm"
      class={actionClass}
      disabled={busy || rowBusy}
      onclick={() => void workflow.openStoredSubtitlePreview(subtitle)}
    >
      <Eye class="h-3.5 w-3.5" aria-hidden="true" />
      <span>{i18n.t("common.preview")}</span>
    </Button>

    <Button
      type="button"
      variant="outline"
      size="sm"
      class={actionClass}
      disabled={busy || rowBusy}
      onclick={() => replaceInputEl?.click()}
    >
      {#if replacePending}
        <SpinnerIcon class="h-3.5 w-3.5" />
      {:else}
        <Pencil class="h-3.5 w-3.5" aria-hidden="true" />
      {/if}
      <span>{replacePending ? i18n.t("common.replacing") : i18n.t("common.replace")}</span>
    </Button>

    {#each moreItems as action (action.icon)}
      <Button
        type="button"
        variant={action.destructive ? "ghost" : "outline"}
        size="sm"
        class={cn(
          actionClass,
          "hidden @min-[34rem]/tracks:inline-flex",
          action.destructive && "ml-auto text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
        )}
        disabled={action.disabled}
        onclick={action.onSelect}
      >
        {#if action.pending}
          <SpinnerIcon class="h-3.5 w-3.5" />
        {:else}
          <action.icon class="h-3.5 w-3.5" aria-hidden="true" />
        {/if}
        <span>{action.label}</span>
      </Button>
    {/each}

    <div class="ml-auto @min-[34rem]/tracks:hidden">
      <RowActionsMenu
        label={i18n.t("common.actions")}
        items={moreItems}
        triggerClass={rowActionIconClassName}
        disabled={busy || rowBusy}
        menuDirection="up"
      />
    </div>
  </div>

  <DeleteSubtitleDialog
    open={workflow.deleteDialogSubtitleId === subtitle.id}
    onOpenChange={(open) => {
      if (open || workflow.deleteDialogSubtitleId === subtitle.id) {
        workflow.setDeleteDialogSubtitleId(open ? subtitle.id : null);
      }
    }}
    {subtitle}
    {deletePending}
    onConfirm={() => void workflow.confirmDeleteSubtitle(subtitle)}
  />
</article>
