<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import type { Pager, Video } from "@/lib/types";

  import type { MovieSortBy } from "@/hooks/use-subtitle-manager/types";
  import { CARD_GRID_CLASS, cardGridPageSize } from "../shared/card-grid";
  import EmptyPanel from "../shared/empty-panel.svelte";
  import LibraryListShell from "../shared/library-list-shell.svelte";
  import LibraryPosterCard from "../shared/library-poster-card.svelte";
  import PlaybackStatusMark from "../shared/playback-status-mark.svelte";
  import LibrarySortControl from "../shared/library-sort-control.svelte";
  import type { LibrarySortOption } from "../shared/library-sort-control";
  import { createCardGridColumns } from "../shared/use-card-grid-columns.svelte.ts";

  const MOVIE_SORT_OPTIONS: LibrarySortOption<MovieSortBy>[] = [
    { value: "year", labelKey: "info.year" },
    { value: "releaseDate", labelKey: "movie.releaseDate" },
    { value: "title", labelKey: "info.title" },
    { value: "updatedAt", labelKey: "movie.updatedTime" },
    { value: "subtitleCount", labelKey: "movie.subtitles" }
  ];

  interface MovieListPanelProps {
    query: string;
    onQueryChange: (value: string) => void;
    videos: Video[];
    pager: Pager;
    sortBy: MovieSortBy;
    sortOrder: "asc" | "desc";
    onSortByChange: (value: MovieSortBy) => void;
    onToggleSortOrder: () => void;
    onSetPage: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
    onOpenManager: (video: Video) => void;
    operationLocked: boolean;
    onRefresh: () => void | Promise<void>;
    refreshing: boolean;
    refreshDisabled: boolean;
    refreshLabel: string;
    pending: boolean;
    visible?: boolean;
  }

  let {
    query,
    onQueryChange,
    videos,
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
    pending,
    visible = true
  }: MovieListPanelProps = $props();

  const i18n = useI18n();

  let measureEl = $state<HTMLDivElement | null>(null);

  createCardGridColumns(
    () => measureEl,
    () => visible,
    (columns) => onPageSizeChange(cardGridPageSize(columns))
  );

  const updatingLabel = $derived(i18n.t("movie.updatingResults"));
</script>

<LibraryListShell
  title={i18n.t("nav.movie")}
  {query}
  {onQueryChange}
  searchAriaLabel={i18n.t("movie.filterAria")}
  searchPlaceholder={i18n.t("movie.filterPlaceholder")}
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
      options={MOVIE_SORT_OPTIONS}
      onValueChange={onSortByChange}
      onToggleOrder={onToggleSortOrder}
    />
  {/snippet}

  <div bind:this={measureEl}>
    {#if videos.length === 0}
      <EmptyPanel>{pending ? updatingLabel : i18n.t("movie.empty")}</EmptyPanel>
    {:else}
      <div class={CARD_GRID_CLASS}>
        {#each videos as video (video.id)}
          {const title = $derived(video.title || video.fileName || "-")}
          {const subCount = $derived(video.subtitles.length)}
          <LibraryPosterCard
            {title}
            subtitle={video.year}
            posterUrl={video.posterUrl}
            badge={subCount === 0
              ? i18n.t("movie.missingSubtitle")
              : i18n.t("movie.subtitleTrackCount", { count: subCount })}
            badgeTone={subCount === 0 ? "warning" : "default"}
            ariaLabel={title || i18n.t("info.movie")}
            {operationLocked}
            onOpen={() => onOpenManager(video)}
          >
            {#snippet status()}
              <PlaybackStatusMark playback={video.playback} variant="overlay" />
            {/snippet}
          </LibraryPosterCard>
        {/each}
      </div>
    {/if}
  </div>
</LibraryListShell>
