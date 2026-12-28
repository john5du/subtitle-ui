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

  function handleOpenChange(next: boolean) {
    if (!next && (uploading || zipLoading)) return;
    onOpenChange(next);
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

<Dialog {open} onOpenChange={handleOpenChange}>
  <DialogContent size="md">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <Archive class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp title={i18n.t("details.selectArchiveSubtitle")} help={helpText} class="pr-0" />
        </div>
      </div>
    </DialogHeader>

    <DialogBody class="gap-2 overflow-hidden pb-0 sm:pb-0">
      {#if mode === "upload"}
        <div class="shrink-0 space-y-2 pb-2">
          <p class="text-xs font-semibold text-muted-foreground">{i18n.t("details.uploadLabelTitle")}</p>
          <Input
            size="sm"
            aria-label={i18n.t("details.uploadLabelTitle")}
            value={zipUploadLabel}
            maxlength={32}
            placeholder="zh&en"
            oninput={(event) => onZipUploadLabelChange(event.currentTarget.value)}
          />
        </div>
      {/if}

      <div class="flex min-h-0 flex-1 flex-col">
        <div class="flex shrink-0 items-center justify-between gap-2">
          <p class="shrink-0 text-xs font-semibold text-muted-foreground">{i18n.t("details.archiveSubtitleFiles")}</p>
          {#if zipPickFileName}
            <p class="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={zipPickFileName}>{zipPickFileName}</p>
          {/if}
          <span class="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
            {zipPickEntries.length}
          </span>
        </div>
        <ScrollArea class={cn("-mx-3 flex-1", zipLoading && "is-pending")}>
          <Table containerClass="overflow-visible rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead>{i18n.t("details.filePath")}</TableHead>
                <TableHead class="hidden w-[88px] text-right sm:table-cell">{i18n.t("details.size")}</TableHead>
                {#if !hidePreview}
                  <TableHead class="w-14 px-1 text-center sm:w-[84px]">{i18n.t("common.preview")}</TableHead>
                {/if}
                <TableHead class="w-14 px-1 text-center sm:w-[72px]">{i18n.t("details.selectFile")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {#each zipPickEntries as entry (entry.id)}
                {const checked = $derived(selectedZipEntryId === entry.id)}
                <TableRow
                  data-state={checked ? "selected" : undefined}
                  class="cursor-pointer hover:bg-surface-subtle data-[state=selected]:hover:bg-selection"
                  onclick={() => {
                    if (busy || uploading || zipLoading) {
                      return;
                    }
                    onSelectZipEntryId(checked ? "" : entry.id);
                  }}
                >
                  <TableCell class="wrap-anywhere font-mono text-xs">
                    {entry.path}
                    <span class="mt-1 block text-muted-foreground sm:hidden">{Math.max(1, Math.round(entry.size / 1024))} KB</span>
                  </TableCell>
                  <TableCell class="hidden text-right text-xs text-muted-foreground sm:table-cell">
                    <span class="font-mono tabular-nums">{Math.max(1, Math.round(entry.size / 1024))}</span>&nbsp;KB
                  </TableCell>
                  {#if !hidePreview}
                    <TableCell class="px-1 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        class="h-7 w-7 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                        title={i18n.t("common.preview")}
                        aria-label={`${i18n.t("common.preview")}: ${entry.path}`}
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
