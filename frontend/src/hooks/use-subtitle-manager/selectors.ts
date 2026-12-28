import type { TranslateFn } from "@/lib/i18n";
import { collectDetectedSeasons, compareTvVideosByEpisode, parseVideoSeasonEpisode } from "@/lib/subtitle-manager/tv-episode";
import { deriveTreeRootPath, normalizeForCompare } from "@/lib/subtitle-manager/path-utils";
import type { DirectoryScanResult, TvSeasonOption, TvSeriesSummary, Video } from "@/lib/types";

const EMPTY_VIDEOS: Video[] = Object.freeze([]) as unknown as Video[];
const EMPTY_SEASON_OPTIONS: TvSeasonOption[] = Object.freeze([]) as unknown as TvSeasonOption[];

export function selectMovieVideos(videos: Video[] | null | undefined): Video[] {
  return videos ?? EMPTY_VIDEOS;
}

export function selectTvRootPath(directoryScan: DirectoryScanResult): string {
  return deriveTreeRootPath(directoryScan.tv ?? [], directoryScan.tvRoot);
}

export function selectTvSeries(rows: TvSeriesSummary[], selectedTvDirPath: string): TvSeriesSummary | null {
  const selectedNorm = normalizeForCompare(selectedTvDirPath);
  return rows.find((item) => normalizeForCompare(item.path) === selectedNorm) ?? null;
}

export function selectTvSeriesVideos(
  selectedTvSeriesPath: string | undefined,
  selectedTvDirPath: string,
  tvEpisodes: Video[],
  tvEpisodesPath: string,
  tvVideosRequestedPath: string
): Video[] {
  const selectedNorm = normalizeForCompare(selectedTvSeriesPath || selectedTvDirPath);
  const loadedNorm = normalizeForCompare(tvEpisodesPath);
  const requestedNorm = normalizeForCompare(tvVideosRequestedPath);
  if (!selectedNorm || selectedNorm !== loadedNorm || selectedNorm !== requestedNorm) {
    return EMPTY_VIDEOS;
  }
  const items = [...tvEpisodes];
  items.sort(compareTvVideosByEpisode);
  return items;
}

export function buildTvSeasonOptions(videos: Video[], t: TranslateFn): TvSeasonOption[] {
  const detectedSeasons = collectDetectedSeasons(videos);
  if (videos.length === 0) {
    return EMPTY_SEASON_OPTIONS;
  }
  const options: TvSeasonOption[] = detectedSeasons.map((season) => ({
    value: `s${String(season).padStart(2, "0")}`,
    label: t("tv.seasonOption", { season: String(season).padStart(2, "0") }),
    season
  }));
  if (videos.some((video) => !parseVideoSeasonEpisode(video))) {
    // The last option remains the latest numbered season by default.
    options.unshift({ value: "unknown", label: t("tv.unidentified") });
  }
  return options;
}

export function filterTvVideosBySeason(
  videos: Video[],
  seasonOptions: TvSeasonOption[],
  selectedTvSeason: string
): Video[] {
  if (seasonOptions.length === 0) {
    return videos;
  }
  const selectedOption =
    seasonOptions.find((item) => item.value === selectedTvSeason) ??
    seasonOptions[seasonOptions.length - 1];
  if (selectedOption.value === "unknown") {
    return videos.filter((video) => !parseVideoSeasonEpisode(video));
  }
  return videos.filter((video) => parseVideoSeasonEpisode(video)?.season === selectedOption.season);
}

export function selectVideo(videos: Video[], videoId: string): Video | null {
  return videos.find((video) => video.id === videoId) ?? null;
}

export function shouldShowTvScanPrompt(
  tvSeriesRows: TvSeriesSummary[],
  scanLastFinishedAt: string | undefined,
  directoryScanGeneratedAt: string
): boolean {
  return tvSeriesRows.length === 0 && !scanLastFinishedAt && !directoryScanGeneratedAt;
}
