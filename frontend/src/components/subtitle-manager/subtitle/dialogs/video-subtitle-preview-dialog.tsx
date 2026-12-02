"use client";

import { useCommittedValue } from "@/hooks/use-committed-value";
import { useEffect, useMemo, useState } from "react";
import { Captions, Play } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { useI18n } from "@/lib/i18n";
import { requestBinary } from "@/lib/subtitle-manager/api-client";
import type { Subtitle, Video } from "@/lib/types";
import { subtitleLanguageDisplayText } from "@/lib/subtitle-language";

import { InlinePending } from "../../shared/pending-state";
import { ArtPlayerHost } from "../playback/artplayer-host";
import { decodeSubtitleFullContent } from "../preview-utils";
import {
  isPlaybackSubtitleFormatSupported,
  subtitleTextToVttBlobUrl
} from "../playback/subtitle-to-vtt";
import { useVideoStreamUrl } from "../playback/use-video-stream-url";

export interface VideoSubtitlePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  video: Video | null;
  initialSubtitleId?: string;
  /** Kept for call-site compatibility; dialog loads content with AbortSignal directly. */
  onLoadSubtitleContent?: (video: Video, subtitle: Subtitle) => Promise<ArrayBuffer>;
}

export function VideoSubtitlePreviewDialog({
  open,
  onOpenChange,
  video,
  initialSubtitleId
}: VideoSubtitlePreviewDialogProps) {
  const { t, locale } = useI18n();
  const artLang = locale === "zh-CN" ? "zh-cn" : "en";
  const [selectedSubtitleId, setSelectedSubtitleId] = useState<string>("__none__");
  const [subtitleBlobUrl, setSubtitleBlobUrl] = useState("");
  const [subtitleStatus, setSubtitleStatus] = useState<
    "idle" | "loading" | "ready" | "error" | "empty" | "unsupported"
  >("idle");
  const [subtitleError, setSubtitleError] = useState("");
  const [playerError, setPlayerError] = useState("");

  const videoId = video?.id ?? null;
  const {
    streamUrl,
    streamKind,
    status: streamStatus,
    error: streamError
  } = useVideoStreamUrl(videoId, open && Boolean(videoId));

  const subtitles = useMemo(() => video?.subtitles ?? [], [video?.subtitles]);
  const selectedSubtitle = useMemo(
    () => (selectedSubtitleId === "__none__" ? null : (subtitles.find((s) => s.id === selectedSubtitleId) ?? null)),
    [subtitles, selectedSubtitleId]
  );
  const selectedSubtitleKey = selectedSubtitle
    ? `${selectedSubtitle.id}|${selectedSubtitle.format}|${selectedSubtitle.modTime}|${selectedSubtitle.size}`
    : "";
  const getSelectedSubtitle = useCommittedValue(selectedSubtitle);
  const sessionKey = open && videoId ? videoId : "";
  const [previousSession, setPreviousSession] = useState("");
  if (previousSession !== sessionKey) {
    setPreviousSession(sessionKey);
    const preferred = sessionKey
      ? (initialSubtitleId && subtitles.some((s) => s.id === initialSubtitleId) && initialSubtitleId) || subtitles[0]?.id || "__none__"
      : "__none__";
    setSelectedSubtitleId(preferred);
    setSubtitleBlobUrl("");
    setSubtitleStatus("idle");
    setSubtitleError("");
    setPlayerError("");
  }

  useEffect(() => {
    const controller = new AbortController();
    let createdUrl = "";
    const track = getSelectedSubtitle();

    async function loadSubtitle() {
      setSubtitleBlobUrl("");
      setSubtitleError("");

      if (!open || !videoId || !selectedSubtitleKey || !track) {
        setSubtitleStatus("idle");
        return;
      }

      const format = track.format || "srt";
      if (!isPlaybackSubtitleFormatSupported(format)) {
        setSubtitleStatus("unsupported");
        return;
      }

      setSubtitleStatus("loading");
      try {
        const buffer = await requestBinary(`/api/videos/${videoId}/subtitles/${track.id}/content`, {
          signal: controller.signal
        });
        if (controller.signal.aborted) {
          return;
        }
        const decoded = decodeSubtitleFullContent(buffer);
        if (!decoded.text.trim()) {
          setSubtitleStatus("empty");
          return;
        }
        const url = subtitleTextToVttBlobUrl(decoded.text, format);
        if (!url) {
          setSubtitleStatus(format === "sub" ? "unsupported" : "empty");
          return;
        }
        createdUrl = url;
        setSubtitleBlobUrl(url);
        setSubtitleStatus("ready");
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        setSubtitleStatus("error");
        setSubtitleError(err instanceof Error ? err.message : String(err));
      }
    }

    void loadSubtitle();
    return () => {
      controller.abort();
      // Delay revoke so ArtPlayer can finish loading the blob track after unmount race.
      if (createdUrl) {
        const toRevoke = createdUrl;
        window.setTimeout(() => URL.revokeObjectURL(toRevoke), 30_000);
      }
    };
  }, [open, videoId, selectedSubtitleKey, getSelectedSubtitle]);

  const title = video?.title || video?.fileName || t("playback.previewTitle");
  // Wait for subtitle settle (ready/empty/error/unsupported/none) so first paint can include VTT.
  const subtitleSettled =
    selectedSubtitleId === "__none__" ||
    subtitleStatus === "ready" ||
    subtitleStatus === "empty" ||
    subtitleStatus === "error" ||
    subtitleStatus === "unsupported" ||
    subtitleStatus === "idle";
  const showPlayer = open && streamStatus === "ready" && Boolean(streamUrl) && subtitleSettled;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <Play className="h-4 w-4" aria-hidden />
            </span>
            <DialogTitle className="truncate pr-0" title={title}>
              {t("playback.previewTitleWithName", { name: title })}
            </DialogTitle>
          </div>
        </DialogHeader>

        <DialogBody className="gap-3 overflow-hidden">
          <div className="surface-panel flex shrink-0 flex-wrap items-center gap-2.5 rounded-xl px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Captions className="h-3.5 w-3.5 text-primary/80" aria-hidden />
              <span>{t("playback.subtitleTrack")}</span>
            </span>
            <Select value={selectedSubtitleId} onValueChange={setSelectedSubtitleId}>
              <SelectTrigger className="w-[min(100%,22rem)]" size="sm">
                <SelectValue placeholder={t("playback.noSubtitle")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{t("playback.noSubtitle")}</SelectItem>
                {subtitles.map((sub) => (
                  <SelectItem key={sub.id} value={sub.id}>
                    {subtitleLanguageDisplayText(sub.language, t)} · {sub.fileName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {subtitleStatus === "loading" ? <InlinePending label={t("playback.subtitleLoading")} /> : null}
            {subtitleStatus === "error" ? (
              <Badge variant="destructive" className="text-[11px]">
                {t("playback.subtitleFailed", { error: subtitleError })}
              </Badge>
            ) : null}
            {subtitleStatus === "empty" ? (
              <Badge variant="secondary" className="text-[11px]">
                {t("playback.subtitleEmpty")}
              </Badge>
            ) : null}
            {subtitleStatus === "unsupported" ? (
              <Badge variant="warning" className="text-[11px]">
                {t("playback.subtitleUnsupported")}
              </Badge>
            ) : null}
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-border/80 bg-black shadow-lg">
            {streamStatus === "loading" || streamStatus === "idle" ? (
              <div className="flex h-full min-h-[16rem] items-center justify-center">
                <InlinePending label={t("playback.streamLoading")} />
              </div>
            ) : null}
            {streamStatus === "error" ? (
              <div className="flex h-full min-h-[16rem] flex-col items-center justify-center gap-2 p-6 text-center">
                <div className="surface-status-destructive max-w-lg space-y-1.5 rounded-xl border px-4 py-3 text-sm">
                  <p>
                    {/preview unavailable|unplayable|HDR|tonemap/i.test(streamError || "")
                      ? t("playback.streamUnplayable")
                      : t("playback.streamFailed", { error: streamError || "-" })}
                  </p>
                  {/preview unavailable|unplayable|HDR|tonemap/i.test(streamError || "") && streamError ? (
                    <p className="text-xs opacity-85">{streamError}</p>
                  ) : null}
                </div>
              </div>
            ) : null}
            {showPlayer ? (
              <ArtPlayerHost
                key={`${streamKind}:${streamUrl}`}
                url={streamUrl}
                streamKind={streamKind}
                subtitleUrl={subtitleStatus === "ready" ? subtitleBlobUrl : undefined}
                subtitleName={selectedSubtitle?.fileName}
                lang={artLang}
                className="aspect-video max-h-full w-full"
                onError={(message) => setPlayerError(message)}
              />
            ) : null}
            {playerError ? (
              <div className="absolute inset-x-0 bottom-0 bg-black/75 px-3 py-2 text-center text-xs text-amber-200 backdrop-blur-md">
                {t("playback.playerError", { error: playerError })}
              </div>
            ) : null}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
