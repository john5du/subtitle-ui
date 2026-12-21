import type { TranslateFn } from "@/lib/i18n";
import { collectDetectedSeasons, compareTvVideosByEpisode, parseVideoSeasonEpisodeForSort } from "@/lib/subtitle-manager/tv-episode";
import { deriveTreeRootPath, normalizeForCompare } from "@/lib/subtitle-manager/path-utils";
import type { TvSeasonOption } from "@/lib/types";

import type { SubtitleManagerSelectors, SubtitleManagerState } from "./types";

export function createSubtitleManagerSelectors(
  state: SubtitleManagerState,
  t: TranslateFn
): SubtitleManagerSelectors {
  const movieVideos = state.movieVideos ?? [];
  const moviePager = state.moviePager;
  const tvPager = state.tvSeriesPager;

  const tvRootPath = deriveTreeRootPath(state.directoryScan.tv ?? [], state.directoryScan.tvRoot);

  const selectedTvSeries = (() => {
    const selectedNorm = normalizeForCompare(state.selectedTvDirPath);
    return state.tvSeriesRows.find((item) => normalizeForCompare(item.path) === selectedNorm) ?? null;
  })();

  const selectedTvSeriesVideos = (() => {
    const selectedNorm = normalizeForCompare(selectedTvSeries?.path || state.selectedTvDirPath);
    const loadedNorm = normalizeForCompare(state.tvEpisodesPath);
    const requestedNorm = normalizeForCompare(state.tvVideosRequestedPath);
    if (!selectedNorm || selectedNorm !== loadedNorm || selectedNorm !== requestedNorm) {
      return [];
    }
    const items = [...state.tvEpisodes];
    items.sort(compareTvVideosByEpisode);
    return items;
  })();

  const tvSeasonOptions: TvSeasonOption[] = collectDetectedSeasons(selectedTvSeriesVideos).map((season) => ({
    value: `s${String(season).padStart(2, "0")}`,
    label: t("tv.seasonOption", { season: String(season).padStart(2, "0") }),
    season
  }));

  const sortedTvVideos = (() => {
    if (tvSeasonOptions.length === 0) {
      return selectedTvSeriesVideos;
    }
    const selectedOption =
      tvSeasonOptions.find((item) => item.value === state.selectedTvSeason) ??
      tvSeasonOptions[tvSeasonOptions.length - 1];
    if (!selectedOption?.season) {
      return selectedTvSeriesVideos;
    }
    return selectedTvSeriesVideos.filter((video) => parseVideoSeasonEpisodeForSort(video).season === selectedOption.season);
  })();

  const selectedMovie = movieVideos.find((video) => video.id === state.selectedVideoIdByType.movie) ?? null;
  const selectedTvVideo = sortedTvVideos.find((video) => video.id === state.selectedVideoIdByType.tv) ?? null;
  const showTvScanPrompt =
    state.tvSeriesRows.length === 0 && !state.scanStatus?.lastFinishedAt && !state.directoryScan.generatedAt;

  return {
    movieVideos,
    moviePager,
    tvPager,
    tvRootPath,
    selectedTvSeries,
    selectedTvSeriesVideos,
    tvSeasonOptions,
    sortedTvVideos,
    selectedMovie,
    selectedTvVideo,
    showTvScanPrompt
  };
}
