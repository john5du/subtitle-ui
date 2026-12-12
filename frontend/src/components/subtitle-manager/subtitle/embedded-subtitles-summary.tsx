"use client";

import { useMemo } from "react";

import { useEmbeddedSubtitles } from "@/hooks/use-embedded-subtitles";
import { useI18n } from "@/lib/i18n";
import { formatSubtitleLanguageLabel } from "@/lib/subtitle-language";
import type { EmbeddedSubtitleTrack } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

import { SpinnerIcon } from "../shared/pending-state";

type EmbeddedSubtitlesSummaryProps = {
  videoId: string | undefined;
  jellyfinEnabled: boolean;
};

const CHINESE_HINT_RE = /中文|国语|粤语|简体|繁体|简中|繁中|chinese|mandarin|cantonese|\bchi\b|\bzho\b|\bzh\b|\bchs\b|\bcht\b|\bcn\b|\btw\b|\bhk\b/i;

function trackLooksChinese(track: EmbeddedSubtitleTrack): boolean {
  const code = formatSubtitleLanguageLabel(track.language).toLowerCase();
  if (code === "zh" || code === "zh-hant" || code.startsWith("zh")) {
    return true;
  }
  if (code.includes("zh") || code.includes("chi") || code.includes("chs") || code.includes("cht")) {
    return true;
  }
  const blob = [track.language, track.title, track.displayTitle].filter(Boolean).join(" ");
  return CHINESE_HINT_RE.test(blob);
}

export function EmbeddedSubtitlesSummary({ videoId, jellyfinEnabled }: EmbeddedSubtitlesSummaryProps) {
  const { t } = useI18n();
  const state = useEmbeddedSubtitles(videoId, jellyfinEnabled);

  const hasChinese = useMemo(() => {
    if (state.status !== "ready") return false;
    return state.tracks.some(trackLooksChinese);
  }, [state]);

  if (!jellyfinEnabled || !videoId || state.status === "idle" || state.status === "hidden") {
    return null;
  }

  if (state.status === "loading") {
    return (
      <Badge variant="secondary" className="gap-1.5">
        <SpinnerIcon className="h-3 w-3" />
        <span>{t("details.embeddedLoading")}</span>
      </Badge>
    );
  }

  if (state.status === "unavailable" || state.status === "error") {
    return (
      <Badge variant="secondary" title={state.status === "error" ? state.message : undefined}>
        {t("details.embeddedUnavailable")}
      </Badge>
    );
  }

  return (
    <Badge variant={hasChinese ? "success" : "secondary"}>
      {hasChinese ? t("details.embeddedChineseYes") : t("details.embeddedChineseNo")}
    </Badge>
  );
}
