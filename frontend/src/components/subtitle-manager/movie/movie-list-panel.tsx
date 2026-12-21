import { memo, useCallback } from "react";

import { useI18n } from "@/lib/i18n";
import type { Pager, Video } from "@/lib/types";

import type { MovieSortBy } from "@/hooks/use-subtitle-manager/types";
import { CARD_GRID_CLASS, cardGridPageSize } from "../shared/card-grid";
import { EmptyPanel } from "../shared/empty-panel";
import { LibraryListShell } from "../shared/library-list-shell";
import { LibraryPosterCard } from "../shared/library-poster-card";
import { PlaybackStatusMark } from "../shared/playback-status-mark";
import { LibrarySortControl, type LibrarySortOption } from "../shared/library-sort-control";
import { useCardGridColumns } from "../shared/use-card-grid-columns";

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
}

export const MovieListPanel = memo(function MovieListPanel({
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
  pending
}: MovieListPanelProps) {
  const { t } = useI18n();

  const handleCardColumnsChange = useCallback(
    (columns: number) => {
      onPageSizeChange(cardGridPageSize(columns));
    },
    [onPageSizeChange]
  );

  const { measureRef } = useCardGridColumns(true, handleCardColumnsChange);

  const updatingLabel = t("movie.updatingResults");

  return (
    <LibraryListShell
      title={t("nav.movie")}
      query={query}
      onQueryChange={onQueryChange}
      searchAriaLabel={t("movie.filterAria")}
      searchPlaceholder={t("movie.filterPlaceholder")}
      sortControl={
        <LibrarySortControl
          value={sortBy}
          order={sortOrder}
          options={MOVIE_SORT_OPTIONS}
          onValueChange={onSortByChange}
          onToggleOrder={onToggleSortOrder}
        />
      }
      onRefresh={onRefresh}
      refreshing={refreshing}
      refreshDisabled={refreshDisabled}
      refreshLabel={refreshLabel}
      pending={pending}
      pager={pager}
      onSetPage={onSetPage}
    >
      <div ref={measureRef}>
        {videos.length === 0 ? (
          <EmptyPanel>{pending ? updatingLabel : t("movie.empty")}</EmptyPanel>
        ) : (
          <div className={CARD_GRID_CLASS}>
            {videos.map((video) => {
              const title = video.title || video.fileName || "-";
              const subCount = video.subtitles.length;
              return (
                <LibraryPosterCard
                  key={video.id}
                  title={title}
                  subtitle={video.year}
                  posterUrl={video.posterUrl}
                  badge={subCount === 0 ? t("movie.missingSubtitle") : t("movie.subtitleTrackCount", { count: subCount })}
                  badgeTone={subCount === 0 ? "warning" : "default"}
                  status={<PlaybackStatusMark playback={video.playback} variant="overlay" />}
                  ariaLabel={title || t("info.movie")}
                  operationLocked={operationLocked}
                  onOpen={() => onOpenManager(video)}
                />
              );
            })}
          </div>
        )}
      </div>
    </LibraryListShell>
  );
});

MovieListPanel.displayName = "MovieListPanel";
