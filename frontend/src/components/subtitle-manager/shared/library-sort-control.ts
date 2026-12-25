import type { MovieSortBy, TvSeriesSortBy } from "@/hooks/use-subtitle-manager/types";
import type { MessageKey } from "@/lib/i18n";

export interface LibrarySortOption<T extends string> {
  value: T;
  labelKey: MessageKey;
}

export const MOVIE_SORT_OPTIONS: LibrarySortOption<MovieSortBy>[] = [
  { value: "year", labelKey: "info.year" },
  { value: "releaseDate", labelKey: "movie.releaseDate" },
  { value: "title", labelKey: "info.title" },
  { value: "updatedAt", labelKey: "movie.updatedTime" },
  { value: "subtitleCount", labelKey: "movie.subtitles" }
];

export const TV_SERIES_SORT_OPTIONS: LibrarySortOption<TvSeriesSortBy>[] = [
  { value: "year", labelKey: "tv.latestYear" },
  { value: "airDate", labelKey: "tv.latestAirDate" },
  { value: "title", labelKey: "info.title" },
  { value: "updatedAt", labelKey: "movie.updatedTime" },
  { value: "videoCount", labelKey: "tv.videos" },
  { value: "noSubtitleCount", labelKey: "tv.noSubtitles" }
];

export { default as LibrarySortControl } from "./library-sort-control.svelte";
