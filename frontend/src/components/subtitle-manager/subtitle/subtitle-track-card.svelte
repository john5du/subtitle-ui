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
    "surface-panel surface-transition p-4 hover:border-border/90 hover:bg-card/95",
    rowBusy && "is-pending",
    className
  )}
>
  <div class="flex items-start gap-3.5">
    <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
      <Captions class="h-5 w-5" />
    </div>

    <div class="min-w-0 flex-1">
      <div class="flex min-w-0 items-start justify-between gap-2">
        <p
          class="min-w-0 flex-1 break-all text-sm font-semibold leading-snug text-foreground"
          title={subtitle.fileName || undefined}
        >
          {subtitle.fileName}
        </p>
        <Badge variant="secondary" class="shrink-0 font-mono text-[11px] uppercase">
          {subtitle.format || "-"}
        </Badge>
      </div>

      <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span class="inline-flex items-center gap-1 font-medium text-foreground/90" title={subtitle.language || undefined}>
          <Languages class="h-3.5 w-3.5 text-primary/80" />
          {subtitleLanguageDisplayText(subtitle.language, i18n.t)}
        </span>
        <span class="text-border" aria-hidden="true">·</span>
        <div class="flex min-w-0 items-center gap-1">
          <span class="min-w-0 truncate" title={sourceText}>
            {sourceText}
          </span>
          <SubtitleSourceDetailButton subtitle={subtitle} sourceLabel={sourceText} />
        </div>
        <span class="text-border" aria-hidden="true">·</span>
        <span class="font-mono">{formatSubtitleSize(subtitle.size)}</span>
        <span class="text-border" aria-hidden="true">·</span>
        <span>{formatTime(subtitle.modTime)}</span>
      </div>
    </div>
  </div>

  <div class="mt-3 flex flex-wrap items-center gap-2">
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
      class="h-8 gap-1.5 px-2.5 text-xs"
      disabled={busy || rowBusy}
      onclick={onPreview}
    >
      <Eye class="h-3.5 w-3.5" />
      <span>{i18n.t("common.preview")}</span>
    </Button>

    <Button
      type="button"
      variant="outline"
      size="sm"
      class="h-8 gap-1.5 px-2.5 text-xs"
      disabled={busy || rowBusy}
      onclick={onReplaceClick}
    >
      {#if replacePending}
        <SpinnerIcon class="h-3.5 w-3.5" />
      {:else}
        <Pencil class="h-3.5 w-3.5" />
      {/if}
      <span>{replacePending ? i18n.t("common.replacing") : i18n.t("common.replace")}</span>
    </Button>

    {#if canConvert}
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="hidden h-8 gap-1.5 px-2.5 text-xs sm:inline-flex"
        disabled={busy || rowBusy}
        onclick={onConvert}
      >
        {#if convertPending}
          <SpinnerIcon class="h-3.5 w-3.5" />
        {:else}
          <FileCode class="h-3.5 w-3.5" />
        {/if}
        <span>{convertPending ? i18n.t("conversion.converting") : i18n.t("conversion.convertToAss")}</span>
      </Button>
    {/if}

    {#if canOffset}
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="hidden h-8 gap-1.5 px-2.5 text-xs sm:inline-flex"
        disabled={busy || rowBusy}
        onclick={onOffset}
      >
        {#if offsetPending}
          <SpinnerIcon class="h-3.5 w-3.5" />
        {:else}
          <Clock class="h-3.5 w-3.5" />
        {/if}
        <span>{offsetPending ? i18n.t("timing.offsetting") : i18n.t("timing.offset")}</span>
      </Button>
    {/if}

    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="ml-auto hidden h-8 gap-1.5 px-2.5 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted sm:inline-flex"
      disabled={busy || rowBusy}
      onclick={onDelete}
    >
      {#if deletePending}
        <SpinnerIcon class="h-3.5 w-3.5" />
      {:else}
        <Trash class="h-3.5 w-3.5" />
      {/if}
      <span>{deletePending ? i18n.t("common.deleting") : i18n.t("common.delete")}</span>
    </Button>

    <div class="ml-auto sm:hidden">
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
