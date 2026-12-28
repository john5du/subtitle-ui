<script lang="ts">
  import { CloudUpload } from "@lucide/svelte";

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

  function handleOpenChange(next: boolean) {
    if (!next && uploadPending) return;
    onOpenChange(next);
  }

  const helpText = $derived(i18n.t("details.uploadLabelDescription"));
  const contextText = $derived(
    pendingUploadFile ? i18n.t("details.fileDescription", { name: pendingUploadFile.name }) : undefined
  );
  const encodingItems = $derived(
    SOURCE_ENCODING_OPTIONS.map((encoding) => ({ value: encoding, label: encoding.toUpperCase() }))
  );
</script>

<Dialog {open} onOpenChange={handleOpenChange}>
  <DialogContent size="sm">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <CloudUpload class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp
            title={i18n.t("details.uploadLabelTitle")}
            help={helpText}
            description={contextText}
            class="pr-0"
          />
        </div>
      </div>
      {#if pendingUploadFile?.name}
        <p class="line-clamp-2 wrap-anywhere pr-10 font-mono text-xs leading-5 text-muted-foreground" title={pendingUploadFile.name}>
          {pendingUploadFile.name}
        </p>
      {/if}
    </DialogHeader>

    <DialogBody>
      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {#each UPLOAD_LANGUAGE_PRESETS as preset (preset.value)}
            {const active = $derived(uploadLabel === preset.value)}
            <button
              type="button"
              disabled={busy}
              aria-pressed={active}
              onclick={() => onUploadLabelChange(preset.value)}
              class={cn(
                "ui-control surface-transition focus-ring-inset inline-flex min-h-8 items-center justify-center rounded-full border px-2 text-xs font-medium pointer-coarse:min-h-9 disabled:cursor-not-allowed disabled:opacity-55",
                active
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-border bg-surface-subtle text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              )}
            >
              {i18n.t(preset.labelKey)}
            </button>
          {/each}
        </div>
        <Input
          size="sm"
          aria-label={i18n.t("details.uploadLabelTitle")}
          value={uploadLabel}
          maxlength={32}
          placeholder="zh&en"
          oninput={(event) => onUploadLabelChange(event.currentTarget.value)}
        />
      </div>

      <div class="space-y-3">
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

<style>
  button {
    white-space: nowrap;
  }
</style>
