<script module lang="ts">
  export type StreamKind = "progressive" | "hls";
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import { cn } from "@/lib/utils";

  export interface ArtPlayerHostProps {
    url: string;
    /** progressive = direct progressive/static; hls = m3u8 via hls.js (Jellyfin audio transcode path). */
    streamKind?: StreamKind;
    subtitleUrl?: string;
    subtitleName?: string;
    lang?: "en" | "zh-cn";
    class?: string;
    onError?: (message: string) => void;
  }

  type ArtInstance = {
    destroy: (removeHtml?: boolean) => void;
    switchUrl: (url: string) => Promise<unknown>;
    switchQuality: (url: string) => Promise<unknown>;
    muted: boolean;
    volume: number;
    fullscreen: boolean;
    fullscreenWeb: boolean;
    subtitle: {
      switch: (
        url: string,
        option?: { name?: string; type?: string; encoding?: string; style?: Partial<CSSStyleDeclaration> }
      ) => void | Promise<unknown>;
      show: boolean;
      style?: (name: string | Partial<CSSStyleDeclaration>, value?: string) => void;
    };
    on: (event: string, handler: (...args: unknown[]) => void) => void;
    once: (event: string, handler: (...args: unknown[]) => void) => void;
  };

  function destroyArtInstance(instance: ArtInstance) {
    try {
      if (instance.fullscreenWeb) {
        instance.fullscreenWeb = false;
      }
    } catch {
      // ignore
    }
    try {
      if (instance.fullscreen) {
        instance.fullscreen = false;
      }
    } catch {
      // ignore
    }
    try {
      instance.destroy(true);
    } catch {
      // ignore
    }
  }

  const DEFAULT_SUBTITLE_STYLE: Partial<CSSStyleDeclaration> = {
    color: "#fff",
    fontSize: "20px",
    textShadow: "0 1px 2px rgba(0,0,0,.9)",
    bottom: "48px"
  };

  const DEFAULT_SUBTITLE_OPTION = {
    encoding: "utf-8",
    escape: false,
    style: DEFAULT_SUBTITLE_STYLE
  };

  function applySubtitle(art: ArtInstance, subtitleUrl: string | undefined, subtitleName: string | undefined) {
    if (!subtitleUrl) {
      try {
        art.subtitle.show = false;
      } catch {
        // ignore
      }
      return;
    }
    void Promise.resolve(
      art.subtitle.switch(subtitleUrl, {
        ...DEFAULT_SUBTITLE_OPTION,
        name: subtitleName || "subtitle",
        style: DEFAULT_SUBTITLE_STYLE
      })
    )
      .then(() => {
        art.subtitle.show = true;
        try {
          art.subtitle.style?.(DEFAULT_SUBTITLE_STYLE);
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // ignore switch failures
      });
  }

  let {
    url,
    streamKind = "progressive",
    subtitleUrl,
    subtitleName,
    lang = "en",
    class: className,
    onError
  }: ArtPlayerHostProps = $props();

  let containerEl = $state<HTMLDivElement | null>(null);
  let artRef: ArtInstance | null = null;
  let hlsRef: { destroy: () => void } | null = null;
  let activeUrl = "";
  let generationRef = 0;
  let syncSubtitleRef: () => void = () => {};

  $effect(() => {
    const hasUrl = Boolean(url);
    const currentStreamKind = streamKind;
    const currentLang = lang;
    const container = containerEl;
    if (!hasUrl || !container) {
      return;
    }
    const initialUrl = untrack(() => url);
    if (!initialUrl) {
      return;
    }
    const generation = ++generationRef;

    void (async () => {
      const Artplayer = (await import("artplayer")).default;
      if (generation !== generationRef) {
        return;
      }

      const ArtplayerCtor = Artplayer as typeof Artplayer & { FULLSCREEN_WEB_IN_BODY?: boolean };
      ArtplayerCtor.FULLSCREEN_WEB_IN_BODY = true;

      const useHls = currentStreamKind === "hls";
      let HlsCtor: (typeof import("hls.js"))["default"] | null = null;
      if (useHls) {
        HlsCtor = (await import("hls.js")).default;
      }
      if (generation !== generationRef) {
        return;
      }

      const startUrl = untrack(() => url) || initialUrl;
      activeUrl = startUrl;

      const art = new Artplayer({
        container,
        url: startUrl,
        volume: 1,
        muted: false,
        autoplay: false,
        autoSize: false,
        autoMini: false,
        screenshot: false,
        setting: true,
        playbackRate: true,
        aspectRatio: true,
        fullscreen: true,
        fullscreenWeb: true,
        pip: false,
        mutex: true,
        backdrop: true,
        playsInline: true,
        lang: currentLang,
        theme: "#f4f4f5",
        // Artplayer validates explicit options, including undefined, before mounting the video.
        type: useHls ? "m3u8" : "",
        customType: useHls
          ? {
              m3u8(video: HTMLVideoElement, src: string) {
                if (!HlsCtor) {
                  return;
                }
                if (HlsCtor.isSupported()) {
                  const hls = new HlsCtor({
                    enableWorker: true,
                    lowLatencyMode: false
                  });
                  hlsRef?.destroy();
                  hlsRef = hls as unknown as { destroy: () => void };
                  hls.loadSource(src);
                  hls.attachMedia(video);
                  hls.on(HlsCtor.Events.ERROR, (_event, data) => {
                    if (data?.fatal) {
                      onError?.(
                        typeof data.type === "string" ? `HLS error: ${data.type}` : "HLS playback failed"
                      );
                    }
                  });
                  return;
                }
                // Safari native HLS
                video.src = src;
              }
            }
          : {},
        // Same-origin stream; avoid crossOrigin so blob: VTT tracks attach reliably.
        moreVideoAttr: {
          preload: "auto",
          playsInline: true
        },
        subtitle: {
          ...DEFAULT_SUBTITLE_OPTION
        }
      }) as unknown as ArtInstance;

      if (generation !== generationRef) {
        destroyArtInstance(art);
        hlsRef?.destroy();
        hlsRef = null;
        return;
      }

      artRef = art;
      let mediaReady = false;
      let appliedSubtitleUrl: string | undefined;

      // The source is already WebVTT. Apply it once after metadata is ready so
      // ArtPlayer does not race multiple short-lived Blob tracks in Safari.
      function syncSubtitle() {
        if (!mediaReady || generation !== generationRef) {
          return;
        }
        const nextUrl = subtitleUrl;
        if (nextUrl === appliedSubtitleUrl) {
          return;
        }
        appliedSubtitleUrl = nextUrl;
        applySubtitle(art, nextUrl, subtitleName);
      }
      syncSubtitleRef = syncSubtitle;

      try {
        art.muted = false;
        art.volume = 1;
      } catch {
        // ignore
      }

      function enableWebFullscreenFallback() {
        if (generation !== generationRef) {
          return;
        }
        try {
          art.fullscreenWeb = true;
        } catch {
          // ignore
        }
      }

      Object.defineProperty(art, "fullscreen", {
        configurable: true,
        enumerable: true,
        get() {
          return art.fullscreenWeb;
        },
        set(value: boolean) {
          art.fullscreenWeb = Boolean(value);
        }
      });

      art.on("video:loadedmetadata", () => {
        if (generation !== generationRef) {
          return;
        }
        mediaReady = true;
        syncSubtitle();
      });

      art.once("video:loadedmetadata", () => {
        if (generation !== generationRef) {
          return;
        }
        try {
          art.muted = false;
          if (art.volume <= 0) {
            art.volume = 1;
          }
        } catch {
          // ignore
        }

        queueMicrotask(() => {
          if (generation !== generationRef) {
            return;
          }
          const native = Object.getOwnPropertyDescriptor(art, "fullscreen");
          if (!native || typeof native.set !== "function" || typeof native.get !== "function") {
            return;
          }
          Object.defineProperty(art, "fullscreen", {
            configurable: true,
            enumerable: true,
            get() {
              try {
                return Boolean(native.get!.call(art)) || art.fullscreenWeb;
              } catch {
                return art.fullscreenWeb;
              }
            },
            set(value: boolean) {
              if (!value) {
                try {
                  native.set!.call(art, false);
                } catch {
                  // ignore
                }
                art.fullscreenWeb = false;
                return;
              }
              try {
                const result = native.set!.call(art, true) as unknown;
                void Promise.resolve(result).catch(() => enableWebFullscreenFallback());
              } catch {
                enableWebFullscreenFallback();
              }
            }
          });
        });
      });

      art.on("fullscreenError", () => {
        enableWebFullscreenFallback();
      });
      art.on("error", (...args: unknown[]) => {
        if (generation !== generationRef) {
          return;
        }
        const first = args[0];
        let message =
          first instanceof Error
            ? first.message
            : typeof first === "string"
              ? first
              : "Video playback failed (codec or container may be unsupported)";
        if (/DEMUXER_ERROR|MEDIA_ERR_SRC_NOT_SUPPORTED|no supported streams|open context failed/i.test(message)) {
          message =
            "Browser cannot decode this stream (container/codec). If audio is missing, ensure Jellyfin can transcode audio to AAC for preview.";
        }
        onError?.(message);
      });

      const latestUrl = untrack(() => url);
      if (latestUrl && latestUrl !== activeUrl) {
        activeUrl = latestUrl;
        void art.switchQuality(latestUrl).catch(() => {
          // Ignore superseded switch errors.
        });
      }
    })();

    return () => {
      generationRef += 1;
      activeUrl = "";
      syncSubtitleRef = () => {};
      const hls = hlsRef;
      hlsRef = null;
      if (hls) {
        try {
          hls.destroy();
        } catch {
          // ignore
        }
      }
      const current = artRef;
      artRef = null;
      if (current) {
        destroyArtInstance(current);
      }
    };
  });

  $effect(() => {
    const nextUrl = url;
    if (!nextUrl || !artRef || nextUrl === activeUrl) {
      return;
    }
    activeUrl = nextUrl;
    void artRef.switchQuality(nextUrl).catch(() => {
      // Ignore superseded ticket renewal switch errors.
    });
  });

  $effect(() => {
    void subtitleUrl;
    void subtitleName;
    syncSubtitleRef();
  });
</script>

<div
  bind:this={containerEl}
  class={cn("relative h-full w-full min-h-[12rem] overflow-hidden bg-[var(--art-canvas)]", className)}
></div>
