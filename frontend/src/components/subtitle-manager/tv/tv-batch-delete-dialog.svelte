<script lang="ts">
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { Trash } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { subtitleLanguageDisplayText } from "@/lib/subtitle-language";
  import type { BatchSubtitleDeleteItem, BatchSubtitleUploadResult, Subtitle, TvSeasonOption, Video } from "@/lib/types";
  import { cn } from "@/lib/utils";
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

  import EmptyPanel from "../shared/empty-panel.svelte";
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
          episodeTitle: video.title || video.fileName || "-"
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

  let previousSource: {
    open: boolean;
    seriesVideos: Video[];
    seasonOptions: TvSeasonOption[];
    initialSeason?: string;
    initialized: boolean;
  } = untrack(() => ({ open, seriesVideos, seasonOptions, initialSeason, initialized: false }));

  $effect(() => {
    if (
      !previousSource.initialized ||
      previousSource.open !== open ||
      previousSource.seriesVideos !== seriesVideos ||
      previousSource.seasonOptions !== seasonOptions ||
      previousSource.initialSeason !== initialSeason
    ) {
      previousSource = { open, seriesVideos, seasonOptions, initialSeason, initialized: true };
      const preferredSeason = seasonOptions.find((option) => option.value === initialSeason)?.season;
      selectedKeys = new SvelteSet(
        open && preferredSeason != null
          ? rows.filter((row) => row.season === preferredSeason).map((row) => row.key)
          : []
      );
      confirmOpen = false;
      deleting = false;
    }
  });

  const selectedCount = $derived(selectedKeys.size);
  const allSelected = $derived(rows.length > 0 && selectedCount === rows.length);
  const operationBusy = $derived(busy || uploading || deleting);

  let dialogOpen = $derived(open);
  let confirmDialogOpen = $derived(confirmOpen);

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
  bind:open={dialogOpen}
  onOpenChange={(next) => {
    if (!next && operationBusy) {
      dialogOpen = open;
      return;
    }
    onOpenChange(next);
  }}
>
  <DialogContent size="lg">
    <DialogHeader>
      <div class="flex items-center gap-3 pr-10">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
          <Trash class="h-4 w-4" aria-hidden="true" />
        </span>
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

    <DialogBody class="gap-3.5 overflow-hidden">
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
        {#each seasonOptions as option (option.value)}
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="h-8 px-3 text-xs"
            disabled={operationBusy || rows.length === 0 || option.season == null}
            onclick={() => selectSeason(option.season)}
          >
            {i18n.t("tv.batchDeleteSelectSeason", { season: option.label })}
          </Button>
        {/each}
        <span class="ml-auto rounded-full bg-surface-subtle px-2.5 py-1 font-mono text-xs text-muted-foreground">
          {i18n.t("tv.batchDeleteSelected", { selected: selectedCount, total: rows.length })}
        </span>
      </div>

      <div class="surface-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
        {#if rows.length === 0}
          <EmptyPanel class="min-h-0 flex-1 border-0 bg-transparent p-6" padded={false}>
            {i18n.t("common.noSubtitles")}
          </EmptyPanel>
        {:else}
          <ScrollArea class="min-h-0 flex-1">
            <Table containerClass="border-0 rounded-none">
              <TableHeader>
                <TableRow>
                  <TableHead class="w-10" />
                  <TableHead>{i18n.t("common.episode")}</TableHead>
                  <TableHead>{i18n.t("tv.batchDeleteFile")}</TableHead>
                  <TableHead class="hidden sm:table-cell">{i18n.t("common.language")}</TableHead>
                  <TableHead class="hidden md:table-cell">{i18n.t("common.format")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {#each rows as row (row.key)}
                  <TableRow
                    data-state={selectedKeys.has(row.key) ? "selected" : undefined}
                    class={cn("cursor-pointer", selectedKeys.has(row.key) && "bg-selection/55")}
                    onclick={() => {
                      if (!operationBusy) {
                        toggleKey(row.key);
                      }
                    }}
                  >
                    <TableCell class="w-10">
                      <input
                        type="checkbox"
                        class="h-4 w-4 accent-primary"
                        checked={selectedKeys.has(row.key)}
                        disabled={operationBusy}
                        onchange={() => toggleKey(row.key)}
                        onclick={(event) => event.stopPropagation()}
                        aria-label={row.subtitle.fileName}
                      />
                    </TableCell>
                    <TableCell>
                      <div class="font-mono text-xs font-semibold text-muted-foreground">{row.episodeCode}</div>
                      <div class="max-w-[220px] truncate text-sm font-medium text-foreground" title={row.episodeTitle}>
                        {row.episodeTitle}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div class="max-w-[280px] truncate font-mono text-xs text-foreground/90" title={row.subtitle.fileName}>
                        {row.subtitle.fileName}
                      </div>
                    </TableCell>
                    <TableCell
                      class="hidden sm:table-cell text-xs text-muted-foreground"
                      title={row.subtitle.language || undefined}
                    >
                      {subtitleLanguageDisplayText(row.subtitle.language, i18n.t)}
                    </TableCell>
                    <TableCell class="hidden md:table-cell">
                      <Badge variant="secondary" class="font-mono text-[11px] uppercase">
                        {row.subtitle.format || "-"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                {/each}
              </TableBody>
            </Table>
          </ScrollArea>
        {/if}
      </div>

      {#if uploading || deleting}
        <p class="shrink-0 text-xs text-muted-foreground">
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
  bind:open={confirmDialogOpen}
  onOpenChange={(next) => {
    if (operationBusy) {
      confirmDialogOpen = confirmOpen;
      return;
    }
    confirmOpen = next;
  }}
>
  <AlertDialogContent size="sm">
    <AlertDialogHeader>
      <div class="flex items-center gap-3">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
          <Trash class="h-4 w-4" aria-hidden="true" />
        </span>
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
