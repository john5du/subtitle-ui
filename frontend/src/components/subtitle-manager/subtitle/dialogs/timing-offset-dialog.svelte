<script lang="ts">
  import { Clock, FileText } from "@lucide/svelte";

  import type { Subtitle } from "@/lib/types";
  import { useI18n } from "@/lib/i18n";
  import { cn } from "@/lib/utils";
  import { Button } from "@/components/ui/button";
  import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogFooter,
    DialogHeader
  } from "@/components/ui/dialog";
  import { DialogTitleWithHelp } from "@/components/ui/dialog-title-with-help";
  import { Input } from "@/components/ui/input";

  import { SpinnerIcon } from "../../shared/pending-state";

  const MAX_OFFSET_SECONDS = 12 * 60 * 60;
  const OFFSET_PRESETS = [-5, -1, -0.5, 0.5, 1, 5];

  interface TimingOffsetDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    subtitle: Subtitle | null;
    offsetSeconds: string;
    onOffsetSecondsChange: (value: string) => void;
    offsetPending: boolean;
    onConfirm: (offsetMs: number) => void;
  }

  function parseOffsetSecondsToMilliseconds(value: string) {
    const trimmed = value.trim();
    if (trimmed === "") {
      return null;
    }
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds)) {
      return null;
    }
    const offsetMs = Math.round(seconds * 1000);
    if (offsetMs === 0 || Math.abs(offsetMs) > MAX_OFFSET_SECONDS * 1000) {
      return null;
    }
    return offsetMs;
  }

  function formatPresetLabel(seconds: number) {
    return `${seconds > 0 ? "+" : ""}${seconds}s`;
  }

  let {
    open,
    onOpenChange,
    subtitle,
    offsetSeconds,
    onOffsetSecondsChange,
    offsetPending,
    onConfirm
  }: TimingOffsetDialogProps = $props();

  const i18n = useI18n();
  let dialogOpen = $state(false);

  $effect.pre(() => {
    dialogOpen = open;
  });

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    dialogOpen = open;
  }

  const offsetMs = $derived(parseOffsetSecondsToMilliseconds(offsetSeconds));
  const contextText = $derived(i18n.t("timing.offsetDescription", { name: subtitle?.fileName ?? "-" }));
  const helpText = $derived(`${i18n.t("timing.offsetHint")}\n${i18n.t("timing.offsetBackupNote")}`);
</script>

<Dialog bind:open={dialogOpen} onOpenChange={handleOpenChange}>
  <DialogContent size="sm">
    <DialogHeader>
      <div class="flex items-center gap-3 pr-10">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <Clock class="h-4 w-4" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp
            title={i18n.t("timing.offsetTitle")}
            help={helpText}
            description={contextText}
            class="pr-0"
          />
        </div>
      </div>
    </DialogHeader>

    <DialogBody>
      <div class="surface-panel flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted-foreground">
        <FileText class="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden="true" />
        <span class="truncate font-mono text-foreground/90" title={subtitle?.fileName || undefined}>
          {subtitle?.fileName ?? "-"}
        </span>
      </div>

      <div class="surface-panel space-y-3 rounded-xl p-3.5">
        <label class="block space-y-2 text-xs">
          <span class="font-medium text-muted-foreground">{i18n.t("timing.offsetSecondsLabel")}</span>
          <Input
            size="sm"
            type="number"
            inputmode="decimal"
            step="0.1"
            min={-MAX_OFFSET_SECONDS}
            max={MAX_OFFSET_SECONDS}
            value={offsetSeconds}
            oninput={(event) => onOffsetSecondsChange(event.currentTarget.value)}
            disabled={offsetPending}
          />
        </label>

        <div class="flex flex-wrap gap-1.5">
          {#each OFFSET_PRESETS as seconds (seconds)}
            {const active = $derived(offsetSeconds.trim() === String(seconds))}
            <button
              type="button"
              disabled={offsetPending}
              onclick={() => onOffsetSecondsChange(String(seconds))}
              class={cn(
                "ui-control surface-transition focus-ring-inset inline-flex h-8 items-center rounded-lg border px-2.5 font-mono text-xs font-medium disabled:pointer-events-none disabled:opacity-50",
                active
                  ? "border-primary/30 bg-selection text-selection-foreground shadow-sm"
                  : "border-border bg-surface-subtle/60 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
              )}
            >
              {formatPresetLabel(seconds)}
            </button>
          {/each}
        </div>

        {#if offsetSeconds.trim() && !offsetMs}
          <p class="text-xs text-destructive-muted">{i18n.t("timing.invalidOffset")}</p>
        {/if}
      </div>
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" onclick={() => onOpenChange(false)} disabled={offsetPending}>
        {i18n.t("common.cancel")}
      </Button>
      <Button
        type="button"
        disabled={!subtitle || !offsetMs || offsetPending}
        onclick={() => {
          if (offsetMs) {
            onConfirm(offsetMs);
          }
        }}
      >
        {#if offsetPending}
          <SpinnerIcon class="h-4 w-4" />
        {/if}
        {offsetPending ? i18n.t("timing.offsetting") : i18n.t("timing.applyOffset")}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
