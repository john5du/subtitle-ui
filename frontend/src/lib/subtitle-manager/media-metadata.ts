import type { Locale } from "@/lib/i18n";
import type { MediaType, TvSeriesSummary } from "@/lib/types";

import { basenamePath } from "./path-utils";

function clean(value: string | undefined | null) {
  return String(value ?? "").trim();
}

export function sameDisplayText(a: string | undefined | null, b: string | undefined | null) {
  return clean(a).toLocaleLowerCase() === clean(b).toLocaleLowerCase();
}

function stripFileExtension(fileName: string) {
  const trimmed = clean(fileName);
  const dot = trimmed.lastIndexOf(".");
  return dot > 0 ? trimmed.slice(0, dot) : trimmed;
}

/** Whether to show a secondary filename line below a video title heading. */
export function shouldShowSecondaryFileName(
  title: string | undefined | null,
  fileName: string | undefined | null
) {
  const cleanFileName = clean(fileName);
  if (!cleanFileName) {
    return false;
  }
  const cleanTitle = clean(title);
  if (!cleanTitle) {
    return false;
  }
  return !sameDisplayText(cleanTitle, cleanFileName) && !sameDisplayText(cleanTitle, stripFileExtension(cleanFileName));
}

/** Returns a subtitle search result's version text only when it differs from the displayed primary title. */
export function secondaryProviderVersion(
  title: string | undefined | null,
  version: string | undefined | null,
  sid?: string | undefined | null
) {
  const cleanVersion = clean(version);
  if (!cleanVersion) {
    return "";
  }
  const primary = clean(title) || cleanVersion || clean(sid);
  return sameDisplayText(cleanVersion, primary) ? "" : cleanVersion;
}

export function tvSeriesDisplayTitleParts(series: TvSeriesSummary | null | undefined, locale: Locale) {
  if (!series) {
    return { title: "", secondaryTitle: "", fullTitle: "" };
  }

  const title = clean(series.title);
  const originalTitle = clean(series.originalTitle);
  const fallback = basenamePath(series.path);
  let displayTitle = "";
  let secondaryTitle = "";

  if (locale === "zh-CN") {
    displayTitle = title || originalTitle || fallback;
    if (title && originalTitle && !sameDisplayText(title, originalTitle)) {
      secondaryTitle = originalTitle;
    }
  } else {
    displayTitle = originalTitle || title || fallback;
  }

  return {
    title: displayTitle,
    secondaryTitle,
    fullTitle: secondaryTitle ? `${displayTitle} ${secondaryTitle}` : displayTitle
  };
}

export function tvSeriesDisplayTitle(series: TvSeriesSummary | null | undefined, locale: Locale) {
  return tvSeriesDisplayTitleParts(series, locale).title;
}

export function tvSeriesSearchTitle(series: TvSeriesSummary | null | undefined) {
  if (!series) {
    return "";
  }
  return basenamePath(series.path) || clean(series.originalTitle) || clean(series.title);
}

export function imdbTitleUrl(imdbId: string | undefined | null) {
  const id = clean(imdbId);
  if (!id) {
    return "";
  }
  return `https://www.imdb.com/title/${encodeURIComponent(id)}/`;
}

export function tmdbTitleUrl(tmdbId: string | undefined | null, mediaType: MediaType) {
  const id = clean(tmdbId);
  if (!id) {
    return "";
  }
  const typePath = mediaType === "tv" ? "tv" : "movie";
  return `https://www.themoviedb.org/${typePath}/${encodeURIComponent(id)}`;
}
