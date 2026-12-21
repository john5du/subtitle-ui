<script lang="ts">
  import { CircleExclamationPoint, Captions, FileText } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";
  import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
  import { ScrollArea } from "@/components/ui/scroll-area";

  import EmptyPanel from "../../shared/empty-panel.svelte";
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
  let dialogOpen = $state(false);

  $effect.pre(() => {
    dialogOpen = open;
  });

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    dialogOpen = open;
  }
</script>

<Dialog bind:open={dialogOpen} onOpenChange={handleOpenChange}>
  <DialogContent size="lg">
    <DialogHeader>
      <div class="flex items-center gap-3 pr-10">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <Captions class="h-4 w-4" aria-hidden="true" />
        </span>
        <DialogTitle class="truncate pr-0" title={previewTitle || undefined}>
          {i18n.t("details.previewTitle", { name: previewTitle || "-" })}
        </DialogTitle>
      </div>
    </DialogHeader>

    <DialogBody class="overflow-hidden">
      <section class="surface-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
        {#if previewStatus === "success"}
          <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-sidebar/45 px-4 py-2.5">
            <div class="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
              <FileText class="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden="true" />
              <span class="truncate font-mono" title={previewTitle || undefined}>
                {previewTitle || "-"}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              {#if previewEncoding}
                <Badge variant="secondary" class="font-mono text-[11px] uppercase">
                  {previewEncoding}
                </Badge>
              {/if}
              {#if previewTruncated}
                <Badge variant="warning" class="text-[11px]">
                  {i18n.t("details.previewTruncated", { count: SUBTITLE_PREVIEW_CHAR_LIMIT })}
                </Badge>
              {/if}
            </div>
          </div>
        {/if}

        {#if previewStatus === "loading"}
          <div class="flex min-h-0 flex-1 items-center justify-center p-6">
            <InlinePending label={i18n.t("details.previewLoading")} />
          </div>
        {:else if previewStatus === "error"}
          <div class="flex min-h-0 flex-1 items-center justify-center p-6">
            <div class="surface-status-destructive flex max-w-lg items-start gap-2.5 rounded-xl border px-4 py-3 text-sm">
              <CircleExclamationPoint class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span class="break-words">{i18n.t("details.previewFailed", { error: previewError || "-" })}</span>
            </div>
          </div>
        {:else if previewStatus === "empty"}
          <div class="flex min-h-0 flex-1 items-center justify-center p-6">
            <EmptyPanel class="min-h-0 border-0 bg-transparent" padded={false}>
              {i18n.t("details.previewEmpty")}
            </EmptyPanel>
          </div>
        {:else if previewStatus === "success"}
          <ScrollArea class="min-h-0 flex-1">
            <pre class="whitespace-pre-wrap break-words p-4 font-mono text-xs leading-6 text-foreground/95 sm:p-5">{previewContent}</pre>
          </ScrollArea>
        {/if}
      </section>
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" onclick={() => onOpenChange(false)}>
        {i18n.t("common.close")}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
