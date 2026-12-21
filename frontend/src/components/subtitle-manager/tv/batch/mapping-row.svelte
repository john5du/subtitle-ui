<script lang="ts">
  import type { TranslateFn } from "@/lib/i18n";
  import type { Video } from "@/lib/types";
  import { parseVideoSeasonEpisode } from "@/lib/subtitle-manager/tv-episode";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

  import type { SeasonBatchRowView } from "../../types";
  import {
    candidateVideosForBatchRow,
    describeBatchEntrySource,
    formatLanguageTypeLabel,
    formatSeasonEpisodeText,
    formatSubtitleExtLabel
  } from "../batch-utils";
  import { ROW_SELECT_PENDING, ROW_SELECT_SKIPPED } from "./types";

  type MappingStatusBadgeVariant = "warning" | "info" | "success" | "secondary";

  function mappingStatusVariant(status: SeasonBatchRowView["status"]): MappingStatusBadgeVariant {
    return status === "unassigned" ? "warning" : status === "manual" ? "info" : status === "auto" ? "success" : "secondary";
  }

  function formatBatchEpisodeOptionLabel(video: Video) {
    const parsed = parseVideoSeasonEpisode(video);
    const code = parsed ? formatSeasonEpisodeText(parsed.season, parsed.episode) : "";
    const title = (video.title || video.fileName || "").trim();
    if (code && title) {
      return `${code} · ${title}`;
    }
    return code || title || video.id;
  }

  let {
    row,
    videos,
    disabled,
    t,
    onSelectionChange
  }: {
    row: SeasonBatchRowView;
    videos: Video[];
    disabled: boolean;
    t: TranslateFn;
    onSelectionChange: (rowId: string, value: string) => void;
  } = $props();

  const source = $derived(describeBatchEntrySource(row.entry));
  const candidates = $derived(candidateVideosForBatchRow(row, videos));
  const selectValue = $derived(row.skipped ? ROW_SELECT_SKIPPED : row.selectedVideoId || ROW_SELECT_PENDING);
  const statusVariant = $derived(mappingStatusVariant(row.status));
  const selectItems = $derived([
    { value: ROW_SELECT_PENDING, label: t("common.pending") },
    { value: ROW_SELECT_SKIPPED, label: t("batch.skip") },
    ...candidates.map((video) => ({ value: video.id, label: formatBatchEpisodeOptionLabel(video) }))
  ]);
</script>

<div class={cn("surface-panel p-3 sm:p-4", row.status === "skipped" && "opacity-75")}>
  <div class="flex flex-col gap-3 xl:flex-row xl:gap-0">
    <div class="min-w-0 space-y-3 xl:flex-1 xl:pr-3">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0 flex-1">
          <p class="break-all text-sm font-semibold">{source.fileName}</p>
          <p class="mt-1 break-all text-xs text-muted-foreground">{source.sourcePath || t("batch.directInput")}</p>
        </div>
        <Badge variant={statusVariant} class="shrink-0 whitespace-nowrap">
          {t(`batch.status.${row.status}`)}
        </Badge>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <Badge variant="secondary">{formatSeasonEpisodeText(row.season, row.episode)}</Badge>
        <Badge variant="outline">{formatLanguageTypeLabel(row.languageType, t)}</Badge>
        {#if row.format}
          <Badge variant="outline">{formatSubtitleExtLabel(row.format)}</Badge>
        {/if}
        <Badge variant="outline">{t("batch.candidates", { count: row.candidateCount })}</Badge>
      </div>
    </div>

    <div class="min-w-0 space-y-2 border-t border-border pt-3 xl:w-[320px] xl:shrink-0 xl:border-l xl:border-t-0 xl:pl-3 xl:pt-0">
      <p class="text-caption font-semibold text-foreground-muted">
        {t("common.episode")}
      </p>
      <Select value={selectValue} onValueChange={(value) => onSelectionChange(row.id, value)} disabled={disabled} items={selectItems}>
        <SelectTrigger size="sm" class="w-full min-w-0 [&>span]:min-w-0 [&>span]:whitespace-normal [&>span]:line-clamp-none h-auto min-h-9">
          <SelectValue placeholder={t("batch.chooseEpisode")} />
        </SelectTrigger>
        <SelectContent class="max-h-72">
          <SelectItem value={ROW_SELECT_PENDING} label={t("common.pending")}>{t("common.pending")}</SelectItem>
          <SelectItem value={ROW_SELECT_SKIPPED} label={t("batch.skip")}>{t("batch.skip")}</SelectItem>
          {#each candidates as video (video.id)}
            <SelectItem
              value={video.id}
              label={formatBatchEpisodeOptionLabel(video)}
              title={video.fileName || video.title || formatBatchEpisodeOptionLabel(video)}
              class="overflow-hidden"
            >
              <span class="block whitespace-normal break-words">{formatBatchEpisodeOptionLabel(video)}</span>
            </SelectItem>
          {/each}
        </SelectContent>
      </Select>
    </div>
  </div>
</div>
