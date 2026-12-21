import { memo, useCallback } from "react";

import { RefreshCw } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { tvSeriesDisplayTitle } from "@/lib/subtitle-manager/media-metadata";
import type { Pager, TvSeriesSummary } from "@/lib/types";
import { Button } from "@/components/ui/button";

import type { TvSeriesSortBy } from "@/hooks/use-subtitle-manager/types";
import { CARD_GRID_CLASS, cardGridPageSize } from "../shared/card-grid";
import { EmptyPanel } from "../shared/empty-panel";
import { LibraryListShell } from "../shared/library-list-shell";
import { LibraryPosterCard } from "../shared/library-poster-card";
import { LibrarySortControl, type LibrarySortOption } from "../shared/library-sort-control";
import { useCardGridColumns } from "../shared/use-card-grid-columns";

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
}

export const TvSeriesListPanel = memo(function TvSeriesListPanel({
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
  pending
}: TvSeriesListPanelProps) {
  const { t, locale } = useI18n();

  const handleCardColumnsChange = useCallback(
    (columns: number) => {
      onPageSizeChange(cardGridPageSize(columns));
    },
    [onPageSizeChange]
  );

  const { measureRef } = useCardGridColumns(true, handleCardColumnsChange);

  const updatingLabel = t("tv.updatingResults");

  const emptyState = showScanPrompt ? (
    <div className="flex flex-col items-center gap-3 text-center">
      <p className="max-w-[320px] text-sm text-muted-foreground">{t("tv.scanPrompt")}</p>
      <Button type="button" className="gap-2" onClick={() => void onTriggerScan()} disabled={loading}>
        <RefreshCw className="h-4 w-4" />
        {t("sidebar.scanMediaLibrary")}
      </Button>
    </div>
  ) : (
    <span>{t("tv.empty")}</span>
  );

  return (
    <LibraryListShell
      title={t("nav.tv")}
      query={query}
      onQueryChange={onQueryChange}
      searchAriaLabel={t("tv.filterAria")}
      searchPlaceholder={t("tv.filterPlaceholder")}
      sortControl={
        <LibrarySortControl
          value={sortBy}
          order={sortOrder}
          options={TV_SERIES_SORT_OPTIONS}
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
        {rows.length === 0 ? (
          <EmptyPanel>{pending ? updatingLabel : emptyState}</EmptyPanel>
        ) : (
          <div className={CARD_GRID_CLASS}>
            {rows.map((row) => {
              const displayTitle = tvSeriesDisplayTitle(row, locale) || t("nav.tv");
              const subtitledVideoCount = Math.max(row.videoCount - row.noSubtitleCount, 0);
              const badgeTone =
                row.noSubtitleCount > 0
                  ? "warning"
                  : row.videoCount > 0
                    ? "success"
                    : "default";
              return (
                <LibraryPosterCard
                  key={row.key}
                  title={displayTitle}
                  subtitle={row.latestEpisodeYear}
                  posterUrl={row.posterUrl}
                  badge={`${subtitledVideoCount}/${row.videoCount}`}
                  badgeTone={badgeTone}
                  ariaLabel={displayTitle}
                  operationLocked={operationLocked}
                  onOpen={() => onOpenManager(row)}
                />
              );
            })}
          </div>
        )}
      </div>
    </LibraryListShell>
  );
});

TvSeriesListPanel.displayName = "TvSeriesListPanel";
