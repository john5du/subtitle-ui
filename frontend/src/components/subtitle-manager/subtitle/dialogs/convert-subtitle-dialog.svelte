<script lang="ts">
  import { FileCode } from "@lucide/svelte";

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

  function handleOpenChange(next: boolean) {
    if (!next && convertPending) return;
    onOpenChange(next);
  }

  const helpText = $derived(i18n.t("conversion.convertSubtitleHint"));
  const contextText = $derived(i18n.t("conversion.convertSubtitleDescription", { name: subtitle?.fileName ?? "-" }));
  const encodingItems = $derived(
    SOURCE_ENCODING_OPTIONS.map((encoding) => ({ value: encoding, label: encoding.toUpperCase() }))
  );
</script>

<Dialog {open} onOpenChange={handleOpenChange}>
  <DialogContent size="sm">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <FileCode class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp
            title={i18n.t("conversion.convertSubtitleTitle")}
            help={helpText}
            description={contextText}
            class="pr-0"
          />
        </div>
      </div>
      {#if subtitle?.fileName}
        <p class="line-clamp-2 wrap-anywhere pr-10 font-mono text-xs leading-5 text-muted-foreground" title={subtitle.fileName}>
          {subtitle.fileName}
        </p>
      {/if}
    </DialogHeader>

    <DialogBody>
      <div class="space-y-2">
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
