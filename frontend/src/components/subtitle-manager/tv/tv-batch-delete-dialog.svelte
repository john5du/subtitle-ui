<script lang="ts">
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { Trash } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { subtitleLanguageDisplayText } from "@/lib/subtitle-language";
  import type { BatchSubtitleDeleteItem, BatchSubtitleUploadResult, Subtitle, TvSeasonOption, Video } from "@/lib/types";
  import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogBody,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle
  } from "@/components/ui/alert-dialog";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";
  import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogFooter,
    DialogHeader
  } from "@/components/ui/dialog";
  import { DialogTitleWithHelp } from "@/components/ui/dialog-title-with-help";
  import { ScrollArea } from "@/components/ui/scroll-area";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

  import RowActionsMenu from "../shared/row-actions-menu.svelte";
  import { formatSeasonEpisodeText, parseVideoSeasonEpisode } from "./batch-utils";

  interface BatchDeleteRow {
    key: string;
    video: Video;
    subtitle: Subtitle;
    season: number | null;
    episodeCode: string;
    episodeTitle: string;
  }

  interface TvBatchDeleteDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    seriesTitle: string;
    seriesVideos: Video[];
    seasonOptions: TvSeasonOption[];
    initialSeason?: string;
    busy: boolean;
    uploading: boolean;
    uploadingMessage: string;
    onDeleteBatch: (items: BatchSubtitleDeleteItem[]) => Promise<BatchSubtitleUploadResult>;
  }

  function rowKey(videoId: string, subtitleId: string) {
    return `${videoId}\0${subtitleId}`;
  }

  function buildRows(videos: Video[]): BatchDeleteRow[] {
    const rows: BatchDeleteRow[] = [];
    for (const video of videos) {
      const parsed = parseVideoSeasonEpisode(video);
      const episodeCode = parsed ? formatSeasonEpisodeText(parsed.season, parsed.episode) : "-";
      for (const subtitle of video.subtitles || []) {
        rows.push({
          key: rowKey(video.id, subtitle.id),
          video,
          subtitle,
          season: parsed?.season ?? null,
          episodeCode,
          episodeTitle: (parsed ? video.title : video.fileName) || video.fileName || "-"
        });
      }
    }
    return rows;
  }

  let {
    open,
    onOpenChange,
    seriesTitle,
    seriesVideos,
    seasonOptions,
    initialSeason,
    busy,
    uploading,
    uploadingMessage,
    onDeleteBatch
  }: TvBatchDeleteDialogProps = $props();

  const i18n = useI18n();
  const rows = $derived(buildRows(seriesVideos));

  function initialSelectedKeys() {
    const preferredSeason = seasonOptions.find((option) => option.value === initialSeason)?.season;
    return new SvelteSet(
      open && preferredSeason != null
        ? rows.filter((row) => row.season === preferredSeason).map((row) => row.key)
        : []
    );
  }

  let selectedKeys = $state.raw(untrack(() => initialSelectedKeys()));
  let confirmOpen = $state(false);
  let deleting = $state(false);

  let previousSourceKey: string | null = null;

  const sourceKey = $derived(
    JSON.stringify([
      open,
      initialSeason ?? null,
      seriesVideos.map((video) => [video.id, (video.subtitles || []).map((subtitle) => subtitle.id)]),
      seasonOptions.map((option) => [option.value, option.season ?? null])
    ])
  );

  $effect(() => {
    const key = sourceKey;
    if (previousSourceKey === key) return;
    previousSourceKey = key;
    if (untrack(() => deleting)) {
      return;
    }
    const preferredSeason = seasonOptions.find((option) => option.value === initialSeason)?.season;
    selectedKeys = new SvelteSet(
      open && preferredSeason != null
        ? rows.filter((row) => row.season === preferredSeason).map((row) => row.key)
        : []
    );
    confirmOpen = false;
  });

  const selectedCount = $derived(rows.reduce((count, row) => count + (selectedKeys.has(row.key) ? 1 : 0), 0));
  const allSelected = $derived(rows.length > 0 && selectedCount === rows.length);
  const operationBusy = $derived(busy || uploading || deleting);
  const seasonActions = $derived.by(() => {
    const seasons = new Set(rows.map((row) => row.season));
    // Keep the season shortcut when unnumbered episodes are also present.
    if (seasons.size < 2) return [];
    return seasonOptions
      .filter((option) => option.season != null && seasons.has(option.season))
      .map((option) => ({
        label: i18n.t("tv.batchDeleteSelectSeason", { season: option.label }),
        onSelect: () => selectSeason(option.season)
      }));
  });

  function toggleKey(key: string) {
    const next = new SvelteSet(selectedKeys);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    selectedKeys = next;
  }

  function selectAll() {
    selectedKeys = new SvelteSet(rows.map((row) => row.key));
  }

  function clearSelection() {
    selectedKeys = new SvelteSet();
  }

  function selectSeason(season: number | null | undefined) {
    if (season == null) {
      return;
    }
    const next = new SvelteSet(selectedKeys);
    for (const row of rows) {
      if (row.season === season) {
        next.add(row.key);
      }
    }
    selectedKeys = next;
  }

  async function handleConfirmDelete() {
    const items = rows
      .filter((row) => selectedKeys.has(row.key))
      .map((row) => ({ video: row.video, subtitle: row.subtitle }));
    if (items.length === 0) {
      return;
    }

    deleting = true;
    try {
      await onDeleteBatch(items);
      confirmOpen = false;
      onOpenChange(false);
    } finally {
      deleting = false;
    }
  }
</script>

<Dialog
  {open}
  onOpenChange={(next) => {
    if (!next && operationBusy) {
      return;
    }
    onOpenChange(next);
  }}
>
  <DialogContent size="lg">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <Trash class="h-4 w-4 shrink-0 text-destructive-muted" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp
            title={i18n.t("tv.batchDeleteTitle")}
            help={i18n.t("tv.batchDeleteDescription", {
              series: seriesTitle || "-",
              count: rows.length
            })}
            class="pr-0"
          />
        </div>
      </div>
    </DialogHeader>

    <DialogBody class="gap-2 overflow-hidden pb-0 sm:pb-0">
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="h-8 px-3 text-xs"
          disabled={operationBusy || rows.length === 0}
          onclick={allSelected ? clearSelection : selectAll}
        >
          {allSelected ? i18n.t("tv.batchDeleteClearSelection") : i18n.t("tv.batchDeleteSelectAll")}
        </Button>
        {#if seasonActions.length > 0}
          <RowActionsMenu
            label={i18n.t("tv.batchDeleteBySeason")}
            items={seasonActions}
            showLabel
            triggerClass="h-8 gap-1.5 px-3 text-xs"
            disabled={operationBusy}
          />
        {/if}
        <span role="status" class="ml-auto text-xs font-medium text-foreground tabular-nums">
          {i18n.t("tv.batchDeleteSelected", { selected: selectedCount, total: rows.length })}
        </span>
      </div>

      {#if rows.length === 0}
        <p class="m-auto text-center text-sm text-muted-foreground">
          {i18n.t("common.noSubtitles")}
        </p>
      {:else}
        <ScrollArea class="-mx-3 flex-1">
          <Table class="table-fixed" containerClass="overflow-visible rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead class="w-11" />
                <TableHead class="hidden w-44 sm:table-cell">{i18n.t("common.episode")}</TableHead>
                <TableHead class="pl-1.5 sm:pl-3">{i18n.t("tv.batchDeleteFile")}</TableHead>
                <TableHead class="hidden w-24 sm:table-cell">{i18n.t("common.language")}</TableHead>
                <TableHead class="hidden w-20 md:table-cell">{i18n.t("common.format")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {#each rows as row (row.key)}
                <TableRow
                  data-state={selectedKeys.has(row.key) ? "selected" : undefined}
                  class="cursor-pointer hover:bg-surface-subtle data-[state=selected]:hover:bg-selection"
                  onclick={() => {
                    if (!operationBusy) {
                      toggleKey(row.key);
                    }
                  }}
                >
                  <TableCell class="w-11 px-0 text-center">
                    <input
                      type="checkbox"
                      class="size-4 align-middle accent-primary"
                      checked={selectedKeys.has(row.key)}
                      disabled={operationBusy}
                      onchange={() => toggleKey(row.key)}
                      onclick={(event) => event.stopPropagation()}
                      aria-label={row.subtitle.fileName}
                    />
                  </TableCell>
                  <TableCell class="hidden sm:table-cell">
                    <div class="font-mono text-xs font-semibold text-muted-foreground">{row.episodeCode}</div>
                    <div class="truncate text-sm font-medium text-foreground" title={row.episodeTitle}>
                      {row.episodeTitle}
                    </div>
                  </TableCell>
                  <TableCell class="pl-1.5 sm:pl-3">
                    <div class="mb-1 flex items-center gap-2 sm:hidden">
                      <span class="shrink-0 font-mono text-xs font-medium">{row.episodeCode}</span>
                      <span class="min-w-0 flex-1 truncate text-sm font-medium" title={row.episodeTitle}>
                        {row.episodeTitle}
                      </span>
                      <span class="max-w-[40%] truncate text-xs text-muted-foreground">
                        {subtitleLanguageDisplayText(row.subtitle.language, i18n.t)}
                      </span>
                    </div>
                    <div class="wrap-anywhere font-mono text-xs text-muted-foreground sm:line-clamp-2 sm:text-foreground/90" title={row.subtitle.fileName}>
                      {row.subtitle.fileName}
                    </div>
                  </TableCell>
                  <TableCell
                    class="hidden wrap-anywhere text-xs text-muted-foreground sm:table-cell"
                    title={row.subtitle.language || undefined}
                  >
                    {subtitleLanguageDisplayText(row.subtitle.language, i18n.t)}
                  </TableCell>
                  <TableCell class="hidden md:table-cell">
                    <Badge variant="secondary" class="font-mono text-xs">
                      {row.subtitle.format || "-"}
                    </Badge>
                  </TableCell>
                </TableRow>
              {/each}
            </TableBody>
          </Table>
        </ScrollArea>
      {/if}

      {#if uploading || deleting}
        <p class="shrink-0 pb-3 text-xs text-muted-foreground">
          {uploadingMessage || i18n.t("status.deletingSubtitlesProgress", { current: 0, total: selectedCount })}
        </p>
      {/if}
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" disabled={operationBusy} onclick={() => onOpenChange(false)}>
        {i18n.t("common.cancel")}
      </Button>
      <Button
        type="button"
        variant="destructive"
        disabled={operationBusy || selectedCount === 0}
        onclick={() => (confirmOpen = true)}
      >
        {i18n.t("tv.batchDeleteConfirmAction")} ({selectedCount})
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

<AlertDialog
  open={confirmOpen}
  onOpenChange={(next) => {
    if (!next && operationBusy) {
      return;
    }
    confirmOpen = next;
  }}
>
  <AlertDialogContent size="sm">
    <AlertDialogHeader>
      <div class="flex items-center gap-2.5">
        <Trash class="h-4 w-4 shrink-0 text-destructive-muted" aria-hidden="true" />
        <AlertDialogTitle>{i18n.t("tv.batchDeleteConfirmTitle")}</AlertDialogTitle>
      </div>
    </AlertDialogHeader>
    <AlertDialogBody>
      <AlertDialogDescription>
        {i18n.t("tv.batchDeleteConfirmDescription", { count: selectedCount })}
      </AlertDialogDescription>
    </AlertDialogBody>
    <AlertDialogFooter>
      <AlertDialogCancel disabled={operationBusy}>{i18n.t("common.cancel")}</AlertDialogCancel>
      <AlertDialogAction
        disabled={operationBusy}
        onclick={(event) => {
          event.preventDefault();
          void handleConfirmDelete();
        }}
      >
        {deleting ? i18n.t("common.deleting") : i18n.t("common.delete")}
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
