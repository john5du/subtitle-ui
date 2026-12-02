import { FileText, UploadCloud } from "lucide-react";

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

export function UploadSubtitleDialog({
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
}: UploadSubtitleDialogProps) {
  const { t } = useI18n();
  const helpText = pendingUploadFile
    ? t("details.fileDescription", { name: pendingUploadFile.name })
    : t("details.uploadLabelDescription");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <UploadCloud className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitleWithHelp title={t("details.uploadLabelTitle")} help={helpText} className="pr-0" />
            </div>
          </div>
        </DialogHeader>

        <DialogBody>
          {pendingUploadFile ? (
            <div className="surface-panel flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted-foreground">
              <FileText className="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden />
              <span className="truncate font-mono text-foreground/90" title={pendingUploadFile.name}>
                {pendingUploadFile.name}
              </span>
            </div>
          ) : null}

          <div className="surface-panel space-y-3 rounded-xl p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {UPLOAD_LANGUAGE_PRESETS.map((preset) => {
                const active = uploadLabel === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    disabled={busy}
                    onClick={() => onUploadLabelChange(preset.value)}
                    className={cn(
                      "ui-control surface-transition focus-ring-inset inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-medium disabled:pointer-events-none disabled:opacity-50",
                      active
                        ? "border-primary/30 bg-selection text-selection-foreground shadow-sm"
                        : "border-border bg-surface-subtle/60 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                    )}
                  >
                    {t(preset.labelKey)}
                  </button>
                );
              })}
            </div>
            <Input
              size="sm"
              value={uploadLabel}
              maxLength={32}
              placeholder="zh&en"
              onChange={(event) => onUploadLabelChange(event.target.value)}
            />
          </div>

          <div className="surface-panel space-y-3 rounded-xl p-3.5">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={convertToAss}
                disabled={!canConvertToAss || busy}
                onChange={(event) => onConvertToAssChange(event.target.checked)}
              />
              <span>{t("conversion.uploadConvertToAss")}</span>
            </label>

            {convertToAss && (
              <div className="space-y-1.5 pt-1">
                <p className="text-xs font-medium text-muted-foreground">{t("conversion.sourceEncoding")}</p>
                <Select value={sourceEncoding} onValueChange={(value) => onSourceEncodingChange(value as SubtitleSourceEncoding)} disabled={busy}>
                  <SelectTrigger size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCE_ENCODING_OPTIONS.map((encoding) => (
                      <SelectItem key={encoding} value={encoding}>
                        {encoding.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={onConfirm} disabled={!pendingUploadFile || busy}>
            {uploadPending ? <SpinnerIcon className="h-4 w-4" /> : null}
            {uploadPending ? t("details.uploading") : t("common.upload")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
