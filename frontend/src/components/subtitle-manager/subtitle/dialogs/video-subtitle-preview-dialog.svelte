<script module lang="ts">
  import type { Subtitle, Video } from "@/lib/types";

  export interface VideoSubtitlePreviewDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    video: Video | null;
    initialSubtitleId?: string;
    /** Kept for call-site compatibility; dialog loads content with AbortSignal directly. */
    onLoadSubtitleContent?: (video: Video, subtitle: Subtitle) => Promise<ArrayBuffer>;
  }
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import { Captions, Play } from "@lucide/svelte";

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
  import { subtitleLanguageDisplayText } from "@/lib/subtitle-language";

  import { InlinePending } from "../../shared/pending-state";
  import ArtPlayerHost from "../playback/artplayer-host.svelte";
  import { decodeSubtitleFullContent } from "../preview-utils";
  import {
    isPlaybackSubtitleFormatSupported,
    subtitleTextToVttBlobUrl
  } from "../playback/subtitle-to-vtt";
  import { useVideoStreamUrl } from "../playback/use-video-stream-url.svelte.ts";

  let { open, onOpenChange, video, initialSubtitleId }: VideoSubtitlePreviewDialogProps = $props();

  const i18n = useI18n();
  let selectedSubtitleId = $state("__none__");
  let subtitleBlobUrl = $state("");
  let subtitleStatus = $state<"idle" | "loading" | "ready" | "error" | "empty" | "unsupported">("idle");
  let subtitleError = $state("");
  let playerError = $state("");
  let playerActivated = $state(false);

  const artLang = $derived(i18n.locale === "zh-CN" ? "zh-cn" : "en");
  const videoId = $derived(video?.id ?? null);
  const stream = useVideoStreamUrl(
    () => videoId,
    () => open && Boolean(videoId)
  );
  const streamUrl = $derived(stream.streamUrl);
  const streamKind = $derived(stream.streamKind);
  const streamStatus = $derived(stream.status);
  const streamError = $derived(stream.error);

  const subtitles = $derived(video?.subtitles ?? []);
  const selectedSubtitle = $derived(
    selectedSubtitleId === "__none__" ? null : (subtitles.find((s) => s.id === selectedSubtitleId) ?? null)
  );
  const selectedSubtitleKey = $derived(
    selectedSubtitle
      ? `${selectedSubtitle.id}|${selectedSubtitle.format}|${selectedSubtitle.modTime}|${selectedSubtitle.size}`
      : ""
  );

  let previousSession = "";
  $effect.pre(() => {
    const sessionKey = open && videoId ? videoId : "";
    if (previousSession !== sessionKey) {
      previousSession = sessionKey;
      const preferred = sessionKey
        ? (initialSubtitleId && subtitles.some((s) => s.id === initialSubtitleId) && initialSubtitleId) ||
          subtitles[0]?.id ||
          "__none__"
        : "__none__";
      selectedSubtitleId = preferred;
      subtitleBlobUrl = "";
      subtitleStatus = "idle";
      subtitleError = "";
      playerError = "";
      playerActivated = false;
    }
  });

  $effect(() => {
    const isOpen = open;
    const currentVideoId = videoId;
    const key = selectedSubtitleKey;

    if (!isOpen || !currentVideoId || !key) {
      subtitleStatus = "idle";
      subtitleBlobUrl = "";
      subtitleError = "";
      return;
    }

    const track = untrack(() => selectedSubtitle);
    if (!track) {
      subtitleStatus = "idle";
      return;
    }

    const format = track.format || "srt";
    if (!isPlaybackSubtitleFormatSupported(format)) {
      subtitleStatus = "unsupported";
      subtitleBlobUrl = "";
      subtitleError = "";
      return;
    }

    const controller = new AbortController();
    let createdUrl = "";
    subtitleBlobUrl = "";
    subtitleError = "";
    subtitleStatus = "loading";

    void (async () => {
      try {
        const buffer = await requestBinary(
          `/api/videos/${currentVideoId}/subtitles/${track.id}/content`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) {
          return;
        }
        const decoded = decodeSubtitleFullContent(buffer);
        if (!decoded.text.trim()) {
          subtitleStatus = "empty";
          return;
        }
        const url = subtitleTextToVttBlobUrl(decoded.text, format);
        if (!url) {
          subtitleStatus = format === "sub" ? "unsupported" : "empty";
          return;
        }
        createdUrl = url;
        subtitleBlobUrl = url;
        subtitleStatus = "ready";
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        subtitleStatus = "error";
        subtitleError = err instanceof Error ? err.message : String(err);
      }
    })();

    return () => {
      controller.abort();
      // Delay revoke so ArtPlayer can finish loading the blob track after unmount race.
      if (createdUrl) {
        const toRevoke = createdUrl;
        window.setTimeout(() => URL.revokeObjectURL(toRevoke), 30_000);
      }
    };
  });

  const videoLabel = $derived((video?.title || video?.fileName || "").trim());
  const dialogTitle = $derived(
    videoLabel ? i18n.t("playback.previewTitleWithName", { name: videoLabel }) : i18n.t("playback.previewTitle")
  );
  // Wait for the initial subtitle load to settle so first paint includes VTT, then keep the
  // player mounted across subsequent subtitle switches so playback position is preserved.
  const subtitleReadyForInitialPaint = $derived(
    !selectedSubtitle || (subtitleStatus !== "idle" && subtitleStatus !== "loading")
  );
  $effect.pre(() => {
    if (!open || !videoId) {
      playerActivated = false;
      return;
    }
    if (streamStatus === "ready" && Boolean(streamUrl) && subtitleReadyForInitialPaint) {
      playerActivated = true;
    }
  });
  const showPlayer = $derived(open && streamStatus === "ready" && Boolean(streamUrl) && playerActivated);
  const isUnplayableStreamError = $derived(/preview unavailable|unplayable|HDR|tonemap/i.test(streamError || ""));

  const subtitleItems = $derived([
    { value: "__none__", label: i18n.t("playback.noSubtitle") },
    ...subtitles.map((sub) => ({
      value: sub.id,
      label: `${subtitleLanguageDisplayText(sub.language, i18n.t)}: ${sub.fileName}`
    }))
  ]);
</script>

<Dialog {open} {onOpenChange}>
  <DialogContent size="xl">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <Play class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <DialogTitle class="truncate pr-0" title={dialogTitle}>
          {dialogTitle}
        </DialogTitle>
      </div>
    </DialogHeader>

    <DialogBody class="gap-0 overflow-hidden p-0 sm:p-0">
      <div class="flex shrink-0 flex-wrap items-center gap-2 px-4 py-2 sm:gap-2.5 sm:px-6 sm:py-3">
        <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Captions class="h-3.5 w-3.5 text-primary/80" aria-hidden="true" />
          <span>{i18n.t("playback.subtitleTrack")}</span>
        </span>
        <Select value={selectedSubtitleId} onValueChange={(value) => (selectedSubtitleId = value)} items={subtitleItems}>
          <SelectTrigger
            class="min-w-0 flex-1 sm:max-w-[22rem]"
            size="sm"
            aria-label={i18n.t("playback.subtitleTrack")}
            title={selectedSubtitle?.fileName}
          >
            <SelectValue placeholder={i18n.t("playback.noSubtitle")} />
          </SelectTrigger>
          <SelectContent>
            {#each subtitleItems as item (item.value)}
              <SelectItem value={item.value} label={item.label}>{item.label}</SelectItem>
            {/each}
          </SelectContent>
        </Select>
        {#if subtitleStatus === "loading"}
          <InlinePending label={i18n.t("playback.subtitleLoading")} />
        {/if}
        {#if subtitleStatus === "error"}
          <Badge variant="destructive" class="text-[11px]">
            {i18n.t("playback.subtitleFailed", { error: subtitleError })}
          </Badge>
        {/if}
        {#if subtitleStatus === "empty"}
          <Badge variant="secondary" class="text-[11px]">
            {i18n.t("playback.subtitleEmpty")}
          </Badge>
        {/if}
        {#if subtitleStatus === "unsupported"}
          <Badge variant="warning" class="text-[11px]">
            {i18n.t("playback.subtitleUnsupported")}
          </Badge>
        {/if}
      </div>

      <div class="relative min-h-0 flex-1 overflow-hidden bg-black">
        {#if streamStatus === "loading" || streamStatus === "idle"}
          <div class="flex h-full items-center justify-center">
            <InlinePending label={i18n.t("playback.streamLoading")} />
          </div>
        {/if}
        {#if streamStatus === "error"}
          <div class="flex h-full flex-col items-center overflow-y-auto p-5 text-center">
            <div class="surface-status-destructive my-auto max-w-lg space-y-1.5 wrap-anywhere rounded-xl border px-4 py-3 text-sm">
              <p>
                {isUnplayableStreamError
                  ? i18n.t("playback.streamUnplayable")
                  : i18n.t("playback.streamFailed", { error: streamError || "-" })}
              </p>
              {#if isUnplayableStreamError && streamError}
                <p class="text-xs opacity-85">{streamError}</p>
              {/if}
            </div>
          </div>
        {/if}
        {#if showPlayer}
          {#key `${videoId ?? ""}:${streamKind}`}
            <ArtPlayerHost
              url={streamUrl}
              {streamKind}
              subtitleUrl={subtitleStatus === "ready" ? subtitleBlobUrl : undefined}
              subtitleName={selectedSubtitle?.fileName}
              lang={artLang}
              class="aspect-video max-h-full w-full"
              onError={(message) => (playerError = message)}
            />
          {/key}
        {/if}
        {#if playerError}
          <div class="surface-status-warning absolute inset-x-0 bottom-0 border-t px-3 py-2 text-center text-xs">
            {i18n.t("playback.playerError", { error: playerError })}
          </div>
        {/if}
      </div>
    </DialogBody>
  </DialogContent>
</Dialog>
