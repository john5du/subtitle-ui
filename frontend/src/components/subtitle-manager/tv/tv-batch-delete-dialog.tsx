"use client";

import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";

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

import { EmptyPanel } from "../shared/empty-panel";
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

export function TvBatchDeleteDialog({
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
}: TvBatchDeleteDialogProps) {
  const { t } = useI18n();
  const rows = useMemo(() => buildRows(seriesVideos), [seriesVideos]);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [selectionSource, setSelectionSource] = useState({ open, seriesVideos, seasonOptions, initialSeason, initialized: false });
  if (!selectionSource.initialized || selectionSource.open !== open || selectionSource.seriesVideos !== seriesVideos ||
      selectionSource.seasonOptions !== seasonOptions || selectionSource.initialSeason !== initialSeason) {
    setSelectionSource({ open, seriesVideos, seasonOptions, initialSeason, initialized: true });
    const preferredSeason = seasonOptions.find((option) => option.value === initialSeason)?.season;
    setSelectedKeys(new Set(open && preferredSeason != null ? rows.filter((row) => row.season === preferredSeason).map((row) => row.key) : []));
    setConfirmOpen(false);
    setDeleting(false);
  }

  const selectedCount = selectedKeys.size;
  const allSelected = rows.length > 0 && selectedCount === rows.length;
  const operationBusy = busy || uploading || deleting;

  function toggleKey(key: string) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  function selectAll() {
    setSelectedKeys(new Set(rows.map((row) => row.key)));
  }

  function clearSelection() {
    setSelectedKeys(new Set());
  }

  function selectSeason(season: number | null | undefined) {
    if (season == null) {
      return;
    }
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const row of rows) {
        if (row.season === season) {
          next.add(row.key);
        }
      }
      return next;
    });
  }

  async function handleConfirmDelete() {
    const items = rows
      .filter((row) => selectedKeys.has(row.key))
      .map((row) => ({ video: row.video, subtitle: row.subtitle }));
    if (items.length === 0) {
      return;
    }

    setDeleting(true);
    try {
      await onDeleteBatch(items);
      setConfirmOpen(false);
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && operationBusy) {
            return;
          }
          onOpenChange(next);
        }}
      >
        <DialogContent size="lg">
          <DialogHeader>
            <div className="flex items-center gap-3 pr-10">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
                <Trash2 className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <DialogTitleWithHelp
                  title={t("tv.batchDeleteTitle")}
                  help={t("tv.batchDeleteDescription", {
                    series: seriesTitle || "-",
                    count: rows.length
                  })}
                  className="pr-0"
                />
              </div>
            </div>
          </DialogHeader>

          <DialogBody className="gap-3.5 overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-3 text-xs"
                disabled={operationBusy || rows.length === 0}
                onClick={allSelected ? clearSelection : selectAll}
              >
                {allSelected ? t("tv.batchDeleteClearSelection") : t("tv.batchDeleteSelectAll")}
              </Button>
              {seasonOptions.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-xs"
                  disabled={operationBusy || rows.length === 0 || option.season == null}
                  onClick={() => selectSeason(option.season)}
                >
                  {t("tv.batchDeleteSelectSeason", { season: option.label })}
                </Button>
              ))}
              <span className="ml-auto rounded-full bg-surface-subtle px-2.5 py-1 font-mono text-xs text-muted-foreground">
                {t("tv.batchDeleteSelected", { selected: selectedCount, total: rows.length })}
              </span>
            </div>

            <div className="surface-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
              {rows.length === 0 ? (
                <EmptyPanel className="min-h-0 flex-1 border-0 bg-transparent p-6" padded={false}>
                  {t("common.noSubtitles")}
                </EmptyPanel>
              ) : (
                <ScrollArea className="min-h-0 flex-1">
                  <Table containerClassName="border-0 rounded-none">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10" />
                        <TableHead>{t("common.episode")}</TableHead>
                        <TableHead>{t("tv.batchDeleteFile")}</TableHead>
                        <TableHead className="hidden sm:table-cell">{t("common.language")}</TableHead>
                        <TableHead className="hidden md:table-cell">{t("common.format")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((row) => {
                        const checked = selectedKeys.has(row.key);
                        return (
                          <TableRow
                            key={row.key}
                            data-state={checked ? "selected" : undefined}
                            className={cn("cursor-pointer", checked && "bg-selection/55")}
                            onClick={() => {
                              if (!operationBusy) {
                                toggleKey(row.key);
                              }
                            }}
                          >
                            <TableCell className="w-10">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                checked={checked}
                                disabled={operationBusy}
                                onChange={() => toggleKey(row.key)}
                                onClick={(event) => event.stopPropagation()}
                                aria-label={row.subtitle.fileName}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="font-mono text-xs font-semibold text-muted-foreground">{row.episodeCode}</div>
                              <div className="max-w-[220px] truncate text-sm font-medium text-foreground" title={row.episodeTitle}>
                                {row.episodeTitle}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="max-w-[280px] truncate font-mono text-xs text-foreground/90" title={row.subtitle.fileName}>
                                {row.subtitle.fileName}
                              </div>
                            </TableCell>
                            <TableCell
                              className="hidden sm:table-cell text-xs text-muted-foreground"
                              title={row.subtitle.language || undefined}
                            >
                              {subtitleLanguageDisplayText(row.subtitle.language, t)}
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant="secondary" className="font-mono text-[11px] uppercase">
                                {row.subtitle.format || "-"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </div>

            {uploading || deleting ? (
              <p className="shrink-0 text-xs text-muted-foreground">{uploadingMessage || t("status.deletingSubtitlesProgress", { current: 0, total: selectedCount })}</p>
            ) : null}
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={operationBusy} onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={operationBusy || selectedCount === 0}
              onClick={() => setConfirmOpen(true)}
            >
              {t("tv.batchDeleteConfirmAction")} ({selectedCount})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={(next) => !operationBusy && setConfirmOpen(next)}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
                <Trash2 className="h-4 w-4" aria-hidden />
              </span>
              <AlertDialogTitle>{t("tv.batchDeleteConfirmTitle")}</AlertDialogTitle>
            </div>
          </AlertDialogHeader>
          <AlertDialogBody>
            <AlertDialogDescription>
              {t("tv.batchDeleteConfirmDescription", { count: selectedCount })}
            </AlertDialogDescription>
          </AlertDialogBody>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={operationBusy}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={operationBusy}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmDelete();
              }}
            >
              {deleting ? t("common.deleting") : t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
