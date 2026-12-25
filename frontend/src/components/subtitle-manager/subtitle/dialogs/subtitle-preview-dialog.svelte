<script lang="ts">
  import { CircleExclamationPoint, Captions } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";
  import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
  } from "@/components/ui/dialog";

  import { InlinePending } from "../../shared/pending-state";
  import { SUBTITLE_PREVIEW_CHAR_LIMIT } from "../preview-utils";

  interface SubtitlePreviewDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    previewTitle: string;
    previewStatus: "idle" | "loading" | "success" | "error" | "empty";
    previewError: string;
    previewContent: string;
    previewEncoding: string;
    previewTruncated: boolean;
  }

  let {
    open,
    onOpenChange,
    previewTitle,
    previewStatus,
    previewError,
    previewContent,
    previewEncoding,
    previewTruncated
  }: SubtitlePreviewDialogProps = $props();

  const i18n = useI18n();
</script>

<Dialog {open} {onOpenChange}>
  <DialogContent size="lg">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <Captions class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <DialogTitle class="truncate pr-0">
          {i18n.t("details.previewTitle")}
        </DialogTitle>
      </div>
      {#if previewTitle || (previewStatus === "success" && previewEncoding)}
        <DialogDescription class="flex items-baseline gap-3 pr-10 font-mono leading-5">
          <span class="line-clamp-2 min-w-0 flex-1 wrap-anywhere" title={previewTitle || undefined}>{previewTitle || "-"}</span>
          {#if previewStatus === "success" && previewEncoding}
            <span class="shrink-0">{previewEncoding}</span>
          {/if}
        </DialogDescription>
      {/if}
      {#if previewStatus === "success" && previewTruncated}
        <Badge variant="warning" class="self-start text-[11px]">
          {i18n.t("details.previewTruncated", { count: SUBTITLE_PREVIEW_CHAR_LIMIT })}
        </Badge>
      {/if}
    </DialogHeader>

    <DialogBody class="overscroll-contain">
      {#if previewStatus === "loading"}
        <div class="flex flex-1 items-center justify-center">
          <InlinePending label={i18n.t("details.previewLoading")} />
        </div>
      {:else if previewStatus === "error"}
        <div class="flex flex-1 items-center justify-center">
          <div class="surface-status-destructive flex max-w-lg items-start gap-2.5 rounded-xl border px-4 py-3 text-sm">
            <CircleExclamationPoint class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span class="break-words">{i18n.t("details.previewFailed", { error: previewError || "-" })}</span>
          </div>
        </div>
      {:else if previewStatus === "empty"}
        <p class="m-auto text-center text-sm text-muted-foreground">{i18n.t("details.previewEmpty")}</p>
      {:else if previewStatus === "success"}
        <pre class="whitespace-pre-wrap wrap-anywhere font-mono text-xs leading-6 text-foreground/95">{previewContent}</pre>
      {/if}
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" onclick={() => onOpenChange(false)}>
        {i18n.t("common.close")}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
