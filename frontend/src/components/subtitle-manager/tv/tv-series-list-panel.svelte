<script lang="ts">
  import { RefreshCw } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { tvSeriesDisplayTitle } from "@/lib/subtitle-manager/media-metadata";
  import type { Pager, TvSeriesSummary } from "@/lib/types";
  import { Button } from "@/components/ui/button";

  import type { TvSeriesSortBy } from "@/hooks/use-subtitle-manager/types";
  import { CARD_GRID_CLASS, cardGridPageSize } from "../shared/card-grid";
  import EmptyPanel from "../shared/empty-panel.svelte";
  import LibraryListShell from "../shared/library-list-shell.svelte";
  import LibraryPosterCard from "../shared/library-poster-card.svelte";
  import LibrarySortControl from "../shared/library-sort-control.svelte";
  import type { LibrarySortOption } from "../shared/library-sort-control";
  import { createCardGridColumns } from "../shared/use-card-grid-columns.svelte.ts";

  const TV_SERIES_SORT_OPTIONS: LibrarySortOption<TvSeriesSortBy>[] = [
    { value: "year", labelKey: "tv.latestYear" },
    { value: "airDate", labelKey: "tv.latestAirDate" },
    { value: "title", labelKey: "info.title" },
    { value: "updatedAt", labelKey: "movie.updatedTime" },
    { value: "videoCount", labelKey: "tv.videos" },
    { value: "noSubtitleCount", labelKey: "tv.noSubtitles" }
  ];

  interface TvSeriesListPanelProps {
    query: string;
    onQueryChange: (value: string) => void;
    rows: TvSeriesSummary[];
    pager: Pager;
    sortBy: TvSeriesSortBy;
    sortOrder: "asc" | "desc";
    onSortByChange: (value: TvSeriesSortBy) => void;
    onToggleSortOrder: () => void;
    onSetPage: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
    onOpenManager: (series: TvSeriesSummary) => void;
    operationLocked: boolean;
    onRefresh: () => void | Promise<void>;
    refreshing: boolean;
    refreshDisabled: boolean;
    refreshLabel: string;
    showScanPrompt: boolean;
    onTriggerScan: () => void;
    loading: boolean;
    pending: boolean;
    visible?: boolean;
  }

  let {
    query,
    onQueryChange,
    rows,
    pager,
    sortBy,
    sortOrder,
    onSortByChange,
    onToggleSortOrder,
    onSetPage,
    onPageSizeChange,
    onOpenManager,
    operationLocked,
    onRefresh,
    refreshing,
    refreshDisabled,
    refreshLabel,
    showScanPrompt,
    onTriggerScan,
    loading,
    pending,
    visible = true
  }: TvSeriesListPanelProps = $props();

  const i18n = useI18n();

  let measureEl = $state<HTMLDivElement | null>(null);

  createCardGridColumns(
    () => measureEl,
    () => visible,
    (columns) => onPageSizeChange(cardGridPageSize(columns))
  );

  const updatingLabel = $derived(i18n.t("tv.updatingResults"));
</script>

<LibraryListShell
  title={i18n.t("nav.tv")}
  {query}
  {onQueryChange}
  searchAriaLabel={i18n.t("tv.filterAria")}
  searchPlaceholder={i18n.t("tv.filterPlaceholder")}
  {onRefresh}
  {refreshing}
  {refreshDisabled}
  {refreshLabel}
  {pending}
  {pager}
  {onSetPage}
>
  {#snippet sortControl()}
    <LibrarySortControl
      value={sortBy}
      order={sortOrder}
      options={TV_SERIES_SORT_OPTIONS}
      onValueChange={onSortByChange}
      onToggleOrder={onToggleSortOrder}
    />
  {/snippet}

  <div bind:this={measureEl}>
    {#if rows.length === 0}
      <EmptyPanel>
        {#if pending}
          {updatingLabel}
        {:else if showScanPrompt}
          <div class="flex flex-col items-center gap-3 text-center">
            <p class="max-w-[320px] text-sm text-muted-foreground">{i18n.t("tv.scanPrompt")}</p>
            <Button type="button" class="gap-2" onclick={() => void onTriggerScan()} disabled={loading}>
              <RefreshCw class="h-4 w-4" />
              {i18n.t("sidebar.scanMediaLibrary")}
            </Button>
          </div>
        {:else}
          <span>{i18n.t("tv.empty")}</span>
        {/if}
      </EmptyPanel>
    {:else}
      <div class={CARD_GRID_CLASS}>
        {#each rows as row (row.key)}
          {const displayTitle = $derived(tvSeriesDisplayTitle(row, i18n.locale) || i18n.t("nav.tv"))}
          {const subtitledVideoCount = $derived(Math.max(row.videoCount - row.noSubtitleCount, 0))}
          {const badgeTone = $derived(
            row.noSubtitleCount > 0 ? "warning" : row.videoCount > 0 ? "success" : "default"
          )}
          <LibraryPosterCard
            title={displayTitle}
            subtitle={row.latestEpisodeYear}
            posterUrl={row.posterUrl}
            badge={`${subtitledVideoCount}/${row.videoCount}`}
            {badgeTone}
            ariaLabel={displayTitle}
            {operationLocked}
            onOpen={() => onOpenManager(row)}
          />
        {/each}
      </div>
    {/if}
  </div>
</LibraryListShell>
