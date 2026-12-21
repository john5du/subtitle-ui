<script lang="ts">
  import { FileText, CloudUpload } from "@lucide/svelte";

  import type { SubtitleSourceEncoding } from "@/lib/types";
  import { useI18n } from "@/lib/i18n";
  import { UPLOAD_LANGUAGE_PRESETS } from "@/lib/subtitle-language";
  import { cn } from "@/lib/utils";
  import { Button } from "@/components/ui/button";
  import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
  import { DialogTitleWithHelp } from "@/components/ui/dialog-title-with-help";
  import { Input } from "@/components/ui/input";
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

  import { SpinnerIcon } from "../../shared/pending-state";

  const SOURCE_ENCODING_OPTIONS: SubtitleSourceEncoding[] = ["auto", "utf-8", "utf-16le", "utf-16be", "gb18030", "big5"];

  interface UploadSubtitleDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    pendingUploadFile: File | null;
    uploadLabel: string;
    onUploadLabelChange: (value: string) => void;
    canConvertToAss: boolean;
    convertToAss: boolean;
    onConvertToAssChange: (value: boolean) => void;
    sourceEncoding: SubtitleSourceEncoding;
    onSourceEncodingChange: (value: SubtitleSourceEncoding) => void;
    onConfirm: () => void;
    busy: boolean;
    uploadPending: boolean;
  }

  let {
    open,
    onOpenChange,
    pendingUploadFile,
    uploadLabel,
    onUploadLabelChange,
    canConvertToAss,
    convertToAss,
    onConvertToAssChange,
    sourceEncoding,
    onSourceEncodingChange,
    onConfirm,
    busy,
    uploadPending
  }: UploadSubtitleDialogProps = $props();

  const i18n = useI18n();
  let dialogOpen = $state(false);

  $effect.pre(() => {
    dialogOpen = open;
  });

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    dialogOpen = open;
  }

  const helpText = $derived(
    pendingUploadFile
      ? i18n.t("details.fileDescription", { name: pendingUploadFile.name })
      : i18n.t("details.uploadLabelDescription")
  );
  const encodingItems = $derived(
    SOURCE_ENCODING_OPTIONS.map((encoding) => ({ value: encoding, label: encoding.toUpperCase() }))
  );
</script>

<Dialog bind:open={dialogOpen} onOpenChange={handleOpenChange}>
  <DialogContent size="sm">
    <DialogHeader>
      <div class="flex items-center gap-3 pr-10">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <CloudUpload class="h-4 w-4" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp title={i18n.t("details.uploadLabelTitle")} help={helpText} class="pr-0" />
        </div>
      </div>
    </DialogHeader>

    <DialogBody>
      {#if pendingUploadFile}
        <div class="surface-panel flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted-foreground">
          <FileText class="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden="true" />
          <span class="truncate font-mono text-foreground/90" title={pendingUploadFile.name}>
            {pendingUploadFile.name}
          </span>
        </div>
      {/if}

      <div class="surface-panel space-y-3 rounded-xl p-3.5">
        <div class="flex flex-wrap gap-1.5">
          {#each UPLOAD_LANGUAGE_PRESETS as preset (preset.value)}
            {const active = $derived(uploadLabel === preset.value)}
            <button
              type="button"
              disabled={busy}
              onclick={() => onUploadLabelChange(preset.value)}
              class={cn(
                "ui-control surface-transition focus-ring-inset inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-medium disabled:pointer-events-none disabled:opacity-50",
                active
                  ? "border-primary/30 bg-selection text-selection-foreground shadow-sm"
                  : "border-border bg-surface-subtle/60 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
              )}
            >
              {i18n.t(preset.labelKey)}
            </button>
          {/each}
        </div>
        <Input
          size="sm"
          value={uploadLabel}
          maxlength={32}
          placeholder="zh&en"
          oninput={(event) => onUploadLabelChange(event.currentTarget.value)}
        />
      </div>

      <div class="surface-panel space-y-3 rounded-xl p-3.5">
        <label class="flex cursor-pointer items-center gap-3 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            class="h-4 w-4 accent-primary"
            checked={convertToAss}
            disabled={!canConvertToAss || busy}
            onchange={(event) => onConvertToAssChange(event.currentTarget.checked)}
          />
          <span>{i18n.t("conversion.uploadConvertToAss")}</span>
        </label>

        {#if convertToAss}
          <div class="space-y-1.5 pt-1">
            <p class="text-xs font-medium text-muted-foreground">{i18n.t("conversion.sourceEncoding")}</p>
            <Select
              value={sourceEncoding}
              onValueChange={(value) => onSourceEncodingChange(value as SubtitleSourceEncoding)}
              disabled={busy}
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
        {/if}
      </div>
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" onclick={() => onOpenChange(false)} disabled={busy}>
        {i18n.t("common.cancel")}
      </Button>
      <Button type="button" onclick={onConfirm} disabled={!pendingUploadFile || busy}>
        {#if uploadPending}
          <SpinnerIcon class="h-4 w-4" />
        {/if}
        {uploadPending ? i18n.t("details.uploading") : i18n.t("common.upload")}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
