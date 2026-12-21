<script lang="ts">
  import { Archive, Eye } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import type { ZipSubtitleEntry } from "@/lib/subtitle-zip";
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
  import { ScrollArea } from "@/components/ui/scroll-area";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

  import { SpinnerIcon } from "../../shared/pending-state";

  interface ArchiveEntryPickerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    mode: "upload" | "replace" | "pick";
    zipPickFileName: string;
    zipPickEntries: ZipSubtitleEntry[];
    zipUploadLabel: string;
    onZipUploadLabelChange: (value: string) => void;
    selectedZipEntryId: string;
    onSelectZipEntryId: (value: string) => void;
    onPreviewEntry: (entry: ZipSubtitleEntry) => void;
    onConfirm: () => void;
    busy: boolean;
    uploading: boolean;
    zipLoading: boolean;
    hidePreview?: boolean;
  }

  let {
    open,
    onOpenChange,
    mode,
    zipPickFileName,
    zipPickEntries,
    zipUploadLabel,
    onZipUploadLabelChange,
    selectedZipEntryId,
    onSelectZipEntryId,
    onPreviewEntry,
    onConfirm,
    busy,
    uploading,
    zipLoading,
    hidePreview = false
  }: ArchiveEntryPickerDialogProps = $props();

  const i18n = useI18n();
  let dialogOpen = $state(false);

  $effect.pre(() => {
    dialogOpen = open;
  });

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    dialogOpen = open;
  }

  const confirmLabel = $derived(
    mode === "upload"
      ? i18n.t("details.confirmUploadFromArchive")
      : mode === "replace"
        ? i18n.t("details.confirmReplaceFromArchive")
        : i18n.t("common.confirm")
  );
  const helpText = $derived(
    i18n.t("details.archiveDescription", { name: zipPickFileName || "-", count: zipPickEntries.length })
  );
</script>

<Dialog bind:open={dialogOpen} onOpenChange={handleOpenChange}>
  <DialogContent size="md">
    <DialogHeader>
      <div class="flex items-center gap-3 pr-10">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <Archive class="h-4 w-4" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp title={i18n.t("details.selectArchiveSubtitle")} help={helpText} class="pr-0" />
        </div>
      </div>
    </DialogHeader>

    <DialogBody class="gap-3.5 overflow-hidden">
      {#if mode === "upload"}
        <div class="surface-panel shrink-0 space-y-2 rounded-xl p-3.5">
          <p class="text-xs font-semibold text-muted-foreground">{i18n.t("details.uploadLabelTitle")}</p>
          <Input
            size="sm"
            value={zipUploadLabel}
            maxlength={32}
            placeholder="zh&en"
            oninput={(event) => onZipUploadLabelChange(event.currentTarget.value)}
          />
        </div>
      {/if}

      <div class="flex min-h-0 flex-1 flex-col gap-2">
        <div class="flex shrink-0 items-center justify-between gap-2">
          <p class="text-xs font-semibold text-muted-foreground">{i18n.t("details.archiveSubtitleFiles")}</p>
          <span class="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
            {zipPickEntries.length}
          </span>
        </div>
        <div class={cn("surface-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl", zipLoading && "is-pending")}>
          <ScrollArea class="min-h-0 flex-1">
            <Table containerClass="border-0 rounded-none">
              <TableHeader>
                <TableRow>
                  <TableHead>{i18n.t("details.filePath")}</TableHead>
                  <TableHead class="w-[88px] text-right">{i18n.t("details.size")}</TableHead>
                  {#if !hidePreview}
                    <TableHead class="w-[84px] text-center">{i18n.t("common.preview")}</TableHead>
                  {/if}
                  <TableHead class="w-[72px] text-center">{i18n.t("details.selectFile")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {#each zipPickEntries as entry (entry.id)}
                  {const checked = $derived(selectedZipEntryId === entry.id)}
                  <TableRow
                    data-state={checked ? "selected" : undefined}
                    class={cn("cursor-pointer", checked && "bg-selection/70")}
                    onclick={() => {
                      if (busy || uploading || zipLoading) {
                        return;
                      }
                      onSelectZipEntryId(checked ? "" : entry.id);
                    }}
                  >
                    <TableCell class="break-all font-mono text-xs">{entry.path}</TableCell>
                    <TableCell class="text-right font-mono text-xs text-muted-foreground">
                      {Math.max(1, Math.round(entry.size / 1024))} KB
                    </TableCell>
                    {#if !hidePreview}
                      <TableCell class="text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          class="h-7 w-7 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                          title={i18n.t("common.preview")}
                          aria-label={i18n.t("common.preview")}
                          onclick={(event) => {
                            event.stopPropagation();
                            onPreviewEntry(entry);
                          }}
                        >
                          <Eye class="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    {/if}
                    <TableCell class="text-center">
                      <input
                        type="checkbox"
                        class="h-4 w-4 accent-primary"
                        checked={checked}
                        disabled={busy || uploading || zipLoading}
                        aria-label={i18n.t("details.actionsForSubtitle", { name: entry.path })}
                        onclick={(event) => event.stopPropagation()}
                        onchange={(event) => {
                          onSelectZipEntryId(event.currentTarget.checked ? entry.id : "");
                        }}
                      />
                    </TableCell>
                  </TableRow>
                {/each}

                {#if zipPickEntries.length === 0}
                  <TableRow>
                    <TableCell colspan={hidePreview ? 3 : 4} class="py-10 text-center text-sm text-muted-foreground">
                      {i18n.t("details.noArchiveEntries")}
                    </TableCell>
                  </TableRow>
                {/if}
              </TableBody>
            </Table>
          </ScrollArea>
        </div>
      </div>
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" onclick={() => onOpenChange(false)} disabled={busy}>
        {i18n.t("common.close")}
      </Button>
      <Button
        type="button"
        onclick={onConfirm}
        disabled={busy || uploading || zipLoading || !selectedZipEntryId}
      >
        {#if uploading}
          <SpinnerIcon class="h-4 w-4" />
        {/if}
        {confirmLabel}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
