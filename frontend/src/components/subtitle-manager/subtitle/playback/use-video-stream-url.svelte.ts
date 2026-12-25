import { untrack } from "svelte";
import { buildApiURL } from "@/lib/api";
import { requestPayload } from "@/lib/subtitle-manager/api-client";

export type StreamKind = "progressive" | "hls";

export interface StreamTicketResponse {
  ticket: string;
  expiresAt: string;
  url: string;
  kind?: StreamKind;
}

const RENEW_BEFORE_MS = 90_000;

function buildStreamUrl(videoId: string, payload: StreamTicketResponse) {
  if (payload.url?.startsWith("/")) {
    return payload.url;
  }
  if (payload.kind === "hls") {
    return `/api/videos/${videoId}/hls/master?ticket=${encodeURIComponent(payload.ticket)}`;
  }
  return `/api/videos/${videoId}/stream?ticket=${encodeURIComponent(payload.ticket)}`;
}

type ValueOrGetter<T> = T | (() => T);

function readValue<T>(value: ValueOrGetter<T>): T {
  return typeof value === "function" ? (value as () => T)() : value;
}

export function useVideoStreamUrl(
  videoIdArg: ValueOrGetter<string | null | undefined>,
  enabledArg: ValueOrGetter<boolean>
) {
  let streamUrl = $state("");
  let streamKind = $state<StreamKind>("progressive");
  let status = $state<"idle" | "loading" | "ready" | "error">("idle");
  let error = $state("");

  let requestId = 0;
  let abortController: AbortController | null = null;
  let renewTimer: ReturnType<typeof setTimeout> | null = null;

  function clearRenewTimer() {
    if (renewTimer != null) {
      clearTimeout(renewTimer);
      renewTimer = null;
    }
  }

  async function reload(opts?: { silent?: boolean }) {
    const videoId = readValue(videoIdArg);
    const enabled = readValue(enabledArg);
    if (!videoId || !enabled) {
      clearRenewTimer();
      abortController?.abort();
      abortController = null;
      streamUrl = "";
      streamKind = "progressive";
      status = "idle";
      error = "";
      return;
    }

    abortController?.abort();
    const controller = new AbortController();
    abortController = controller;
    const currentRequestId = ++requestId;
    if (!opts?.silent) {
      status = "loading";
      error = "";
    }

    try {
      const payload = await requestPayload<StreamTicketResponse>(`/api/videos/${videoId}/stream-ticket`, {
        method: "POST",
        signal: controller.signal
      });
      if (currentRequestId !== requestId || controller.signal.aborted) {
        return;
      }
      const kind: StreamKind = payload.kind === "hls" ? "hls" : "progressive";
      streamKind = kind;
      streamUrl = buildApiURL(buildStreamUrl(videoId, { ...payload, kind }));
      status = "ready";
      error = "";

      clearRenewTimer();
      const expiresAt = Date.parse(payload.expiresAt);
      if (Number.isFinite(expiresAt)) {
        const delay = Math.max(5_000, expiresAt - Date.now() - RENEW_BEFORE_MS);
        renewTimer = setTimeout(() => {
          void reload({ silent: true });
        }, delay);
      }
    } catch (err) {
      if (controller.signal.aborted || currentRequestId !== requestId) {
        return;
      }
      if (!opts?.silent) {
        streamUrl = "";
        streamKind = "progressive";
        status = "error";
        error = err instanceof Error ? err.message : String(err);
      }
    }
  }

  $effect(() => {
    void readValue(videoIdArg);
    void readValue(enabledArg);
    untrack(() => {
      void reload();
    });
    return () => {
      requestId += 1;
      clearRenewTimer();
      abortController?.abort();
      abortController = null;
    };
  });

  return {
    get streamUrl() {
      return streamUrl;
    },
    get streamKind() {
      return streamKind;
    },
    get status() {
      return status;
    },
    get error() {
      return error;
    },
    reload
  };
}
