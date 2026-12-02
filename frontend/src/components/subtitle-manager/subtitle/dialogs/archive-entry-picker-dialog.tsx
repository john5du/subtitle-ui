import { Archive, Eye } from "lucide-react";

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

export function ArchiveEntryPickerDialog({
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
}: ArchiveEntryPickerDialogProps) {
  const { t } = useI18n();
  const confirmLabel =
    mode === "upload"
      ? t("details.confirmUploadFromArchive")
      : mode === "replace"
        ? t("details.confirmReplaceFromArchive")
        : t("common.confirm");
  const helpText = t("details.archiveDescription", { name: zipPickFileName || "-", count: zipPickEntries.length });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <Archive className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitleWithHelp title={t("details.selectArchiveSubtitle")} help={helpText} className="pr-0" />
            </div>
          </div>
        </DialogHeader>

        <DialogBody className="gap-3.5 overflow-hidden">
          {mode === "upload" && (
            <div className="surface-panel shrink-0 space-y-2 rounded-xl p-3.5">
              <p className="text-xs font-semibold text-muted-foreground">{t("details.uploadLabelTitle")}</p>
              <Input
                size="sm"
                value={zipUploadLabel}
                maxLength={32}
                placeholder="zh&en"
                onChange={(event) => onZipUploadLabelChange(event.target.value)}
              />
            </div>
          )}

          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex shrink-0 items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted-foreground">{t("details.archiveSubtitleFiles")}</p>
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                {zipPickEntries.length}
              </span>
            </div>
            <div className={cn("surface-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl", zipLoading && "is-pending")}>
              <ScrollArea className="min-h-0 flex-1">
                <Table containerClassName="border-0 rounded-none">
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("details.filePath")}</TableHead>
                      <TableHead className="w-[88px] text-right">{t("details.size")}</TableHead>
                      {!hidePreview ? <TableHead className="w-[84px] text-center">{t("common.preview")}</TableHead> : null}
                      <TableHead className="w-[72px] text-center">{t("details.selectFile")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {zipPickEntries.map((entry) => {
                      const checked = selectedZipEntryId === entry.id;
                      return (
                        <TableRow
                          key={entry.id}
                          data-state={checked ? "selected" : undefined}
                          className={cn("cursor-pointer", checked && "bg-selection/70")}
                          onClick={() => {
                            if (busy || uploading || zipLoading) {
                              return;
                            }
                            onSelectZipEntryId(checked ? "" : entry.id);
                          }}
                        >
                          <TableCell className="break-all font-mono text-xs">{entry.path}</TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">
                            {Math.max(1, Math.round(entry.size / 1024))} KB
                          </TableCell>
                          {!hidePreview ? (
                            <TableCell className="text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                                title={t("common.preview")}
                                aria-label={t("common.preview")}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onPreviewEntry(entry);
                                }}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            </TableCell>
                          ) : null}
                          <TableCell className="text-center">
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-primary"
                              checked={checked}
                              disabled={busy || uploading || zipLoading}
                              aria-label={t("details.actionsForSubtitle", { name: entry.path })}
                              onClick={(event) => event.stopPropagation()}
                              onChange={(event) => {
                                onSelectZipEntryId(event.target.checked ? entry.id : "");
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}

                    {zipPickEntries.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={hidePreview ? 3 : 4} className="py-10 text-center text-sm text-muted-foreground">
                          {t("details.noArchiveEntries")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t("common.close")}
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={busy || uploading || zipLoading || !selectedZipEntryId}
          >
            {uploading ? <SpinnerIcon className="h-4 w-4" /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
