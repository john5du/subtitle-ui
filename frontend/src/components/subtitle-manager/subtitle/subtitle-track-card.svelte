<script module lang="ts">
  import type { Snippet } from "svelte";
  import { rowActionIconClassName } from "@/components/ui/control-sizes";
  import type { PendingSubtitleAction, Subtitle } from "@/lib/types";

  /** Re-export for movie drawer bulk action buttons. */
  export const subtitleRowActionIconClassName = rowActionIconClassName;

  export interface SubtitleTrackCardProps {
    subtitle: Subtitle;
    busy: boolean;
    subtitleAction?: PendingSubtitleAction | null;
    formatTime: (value: string | undefined | null) => string;
    replaceInputRef: (node: HTMLInputElement | null) => void;
    onReplaceFileChange: (event: Event) => void;
    onPreview: () => void;
    onReplaceClick: () => void;
    onConvert: () => void;
    onOffset: () => void;
    onDelete: () => void;
    deleteDialog?: Snippet;
    class?: string;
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
  import type { RowActionItem } from "../types";
  import SubtitleSourceDetailButton from "./source-detail-button.svelte";
  import { formatSubtitleSourceLabel } from "./source-utils";
  import {
    ACCEPTED_SUBTITLE_UPLOAD_TYPES,
    formatSubtitleSize,
    isSRTSubtitle,
    isTimingOffsetSupported
  } from "./use-subtitle-file-workflow.svelte.ts";

  let {
    subtitle,
    busy,
    subtitleAction,
    formatTime,
    replaceInputRef,
    onReplaceFileChange,
    onPreview,
    onReplaceClick,
    onConvert,
    onOffset,
    onDelete,
    deleteDialog,
    class: className
  }: SubtitleTrackCardProps = $props();

  const i18n = useI18n();
  let replaceInputEl = $state<HTMLInputElement | null>(null);

  const replacePending = $derived(subtitleAction?.kind === "replace" && subtitleAction.subtitleId === subtitle.id);
  const convertPending = $derived(subtitleAction?.kind === "convert" && subtitleAction.subtitleId === subtitle.id);
  const offsetPending = $derived(subtitleAction?.kind === "offset" && subtitleAction.subtitleId === subtitle.id);
  const deletePending = $derived(subtitleAction?.kind === "delete" && subtitleAction.subtitleId === subtitle.id);
  const rowBusy = $derived(replacePending || convertPending || offsetPending || deletePending);
  const sourceText = $derived.by(() => formatSubtitleSourceLabel(subtitle, i18n.t));
  const canConvert = $derived(isSRTSubtitle(subtitle));
  const canOffset = $derived(isTimingOffsetSupported(subtitle));

  const moreItems = $derived.by<RowActionItem[]>(() => [
    ...(canConvert
      ? [
          {
            label: convertPending ? i18n.t("conversion.converting") : i18n.t("conversion.convertToAss"),
            disabled: busy || rowBusy,
            onSelect: onConvert
          }
        ]
      : []),
    ...(canOffset
      ? [
          {
            label: offsetPending ? i18n.t("timing.offsetting") : i18n.t("timing.offset"),
            disabled: busy || rowBusy,
            onSelect: onOffset
          }
        ]
      : []),
    {
      label: deletePending ? i18n.t("common.deleting") : i18n.t("common.delete"),
      destructive: true,
      disabled: busy || rowBusy,
      onSelect: onDelete
    }
  ]);

  $effect(() => {
    replaceInputRef(replaceInputEl);
    return () => replaceInputRef(null);
  });
</script>

<article
  aria-busy={rowBusy || undefined}
  class={cn(
    "surface-panel surface-transition p-2.5 hover:border-input/80 sm:p-3 xl:p-4 @min-[60rem]/tracks:flex @min-[60rem]/tracks:items-center @min-[60rem]/tracks:gap-6",
    rowBusy && "is-pending",
    className
  )}
>
  <div class="min-w-0 flex-1 space-y-1.5 xl:space-y-2">
    <div class="flex min-w-0 items-start justify-between gap-3 @min-[60rem]/tracks:justify-start">
      <div class="flex min-w-0 flex-1 items-start gap-2.5 @min-[60rem]/tracks:flex-initial">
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

  <div class="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2 xl:mt-3.5 xl:gap-2 xl:pt-3 @min-[60rem]/tracks:mt-0 @min-[60rem]/tracks:max-w-[58%] @min-[60rem]/tracks:justify-end @min-[60rem]/tracks:border-t-0 @min-[60rem]/tracks:pt-0">
    <input
      bind:this={replaceInputEl}
      type="file"
      accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
      class="hidden"
      tabindex={-1}
      aria-hidden="true"
      onchange={onReplaceFileChange}
    />

    <Button
      type="button"
      variant="outline"
      size="sm"
      class="h-8 gap-1.5 px-3 text-xs"
      disabled={busy || rowBusy}
      onclick={onPreview}
    >
      <Eye class="h-3.5 w-3.5" aria-hidden="true" />
      <span>{i18n.t("common.preview")}</span>
    </Button>

    <Button
      type="button"
      variant="outline"
      size="sm"
      class="h-8 gap-1.5 px-3 text-xs"
      disabled={busy || rowBusy}
      onclick={onReplaceClick}
    >
      {#if replacePending}
        <SpinnerIcon class="h-3.5 w-3.5" />
      {:else}
        <Pencil class="h-3.5 w-3.5" aria-hidden="true" />
      {/if}
      <span>{replacePending ? i18n.t("common.replacing") : i18n.t("common.replace")}</span>
    </Button>

    {#if canConvert}
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="hidden h-8 gap-1.5 px-3 text-xs @min-[34rem]/tracks:inline-flex"
        disabled={busy || rowBusy}
        onclick={onConvert}
      >
        {#if convertPending}
          <SpinnerIcon class="h-3.5 w-3.5" />
        {:else}
          <FileCode class="h-3.5 w-3.5" aria-hidden="true" />
        {/if}
        <span>{convertPending ? i18n.t("conversion.converting") : i18n.t("conversion.convertToAss")}</span>
      </Button>
    {/if}

    {#if canOffset}
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="hidden h-8 gap-1.5 px-3 text-xs @min-[34rem]/tracks:inline-flex"
        disabled={busy || rowBusy}
        onclick={onOffset}
      >
        {#if offsetPending}
          <SpinnerIcon class="h-3.5 w-3.5" />
        {:else}
          <Clock class="h-3.5 w-3.5" aria-hidden="true" />
        {/if}
        <span>{offsetPending ? i18n.t("timing.offsetting") : i18n.t("timing.offset")}</span>
      </Button>
    {/if}

    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="ml-auto hidden h-8 @min-[60rem]/tracks:ml-1 gap-1.5 px-3 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted @min-[34rem]/tracks:inline-flex"
      disabled={busy || rowBusy}
      onclick={onDelete}
    >
      {#if deletePending}
        <SpinnerIcon class="h-3.5 w-3.5" />
      {:else}
        <Trash class="h-3.5 w-3.5" aria-hidden="true" />
      {/if}
      <span>{deletePending ? i18n.t("common.deleting") : i18n.t("common.delete")}</span>
    </Button>

    <div class="ml-auto @min-[34rem]/tracks:hidden">
      <RowActionsMenu
        label={i18n.t("common.actions")}
        items={moreItems}
        triggerClass={subtitleRowActionIconClassName}
        disabled={busy || rowBusy}
        menuDirection="up"
      />
    </div>
  </div>

  {@render deleteDialog?.()}
</article>
