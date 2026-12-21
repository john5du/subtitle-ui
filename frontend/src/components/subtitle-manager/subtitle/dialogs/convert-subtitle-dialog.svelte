<script lang="ts">
  import { FileCode, FileText } from "@lucide/svelte";

  import type { Subtitle, SubtitleSourceEncoding } from "@/lib/types";
  import { useI18n } from "@/lib/i18n";
  import { Button } from "@/components/ui/button";
  import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
  import { DialogTitleWithHelp } from "@/components/ui/dialog-title-with-help";
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

  import { SpinnerIcon } from "../../shared/pending-state";

  const SOURCE_ENCODING_OPTIONS: SubtitleSourceEncoding[] = ["auto", "utf-8", "utf-16le", "utf-16be", "gb18030", "big5"];

  interface ConvertSubtitleDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    subtitle: Subtitle | null;
    sourceEncoding: SubtitleSourceEncoding;
    onSourceEncodingChange: (value: SubtitleSourceEncoding) => void;
    convertPending: boolean;
    onConfirm: () => void;
  }

  let {
    open,
    onOpenChange,
    subtitle,
    sourceEncoding,
    onSourceEncodingChange,
    convertPending,
    onConfirm
  }: ConvertSubtitleDialogProps = $props();

  const i18n = useI18n();
  let dialogOpen = $state(false);

  $effect.pre(() => {
    dialogOpen = open;
  });

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    dialogOpen = open;
  }

  const helpText = $derived(i18n.t("conversion.convertSubtitleDescription", { name: subtitle?.fileName ?? "-" }));
  const encodingItems = $derived(
    SOURCE_ENCODING_OPTIONS.map((encoding) => ({ value: encoding, label: encoding.toUpperCase() }))
  );
</script>

<Dialog bind:open={dialogOpen} onOpenChange={handleOpenChange}>
  <DialogContent size="sm">
    <DialogHeader>
      <div class="flex items-center gap-3 pr-10">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <FileCode class="h-4 w-4" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp title={i18n.t("conversion.convertSubtitleTitle")} help={helpText} class="pr-0" />
        </div>
      </div>
    </DialogHeader>

    <DialogBody>
      {#if subtitle?.fileName}
        <div class="surface-panel flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted-foreground">
          <FileText class="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden="true" />
          <span class="truncate font-mono text-foreground/90" title={subtitle.fileName}>
            {subtitle.fileName}
          </span>
        </div>
      {/if}

      <div class="surface-panel space-y-2 rounded-xl p-3.5">
        <p class="text-xs font-medium text-muted-foreground">{i18n.t("conversion.sourceEncoding")}</p>
        <Select
          value={sourceEncoding}
          onValueChange={(value) => onSourceEncodingChange(value as SubtitleSourceEncoding)}
          disabled={convertPending}
          items={encodingItems}
        >
          <SelectTrigger size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {#each encodingItems as option (option.value)}
              <SelectItem value={option.value} label={option.label}>{option.label}</SelectItem>
            {/each}
          </SelectContent>
        </Select>
      </div>
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" onclick={() => onOpenChange(false)} disabled={convertPending}>
        {i18n.t("common.cancel")}
      </Button>
      <Button type="button" onclick={onConfirm} disabled={!subtitle || convertPending}>
        {#if convertPending}
          <SpinnerIcon class="h-4 w-4" />
        {/if}
        {convertPending ? i18n.t("conversion.converting") : i18n.t("conversion.convertToAss")}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
