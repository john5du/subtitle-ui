import { FileCode2, FileText } from "lucide-react";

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

export function ConvertSubtitleDialog({
  open,
  onOpenChange,
  subtitle,
  sourceEncoding,
  onSourceEncodingChange,
  convertPending,
  onConfirm
}: ConvertSubtitleDialogProps) {
  const { t } = useI18n();
  const helpText = t("conversion.convertSubtitleDescription", { name: subtitle?.fileName ?? "-" });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <FileCode2 className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitleWithHelp title={t("conversion.convertSubtitleTitle")} help={helpText} className="pr-0" />
            </div>
          </div>
        </DialogHeader>

        <DialogBody>
          {subtitle?.fileName ? (
            <div className="surface-panel flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted-foreground">
              <FileText className="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden />
              <span className="truncate font-mono text-foreground/90" title={subtitle.fileName}>
                {subtitle.fileName}
              </span>
            </div>
          ) : null}

          <div className="surface-panel space-y-2 rounded-xl p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{t("conversion.sourceEncoding")}</p>
            <Select
              value={sourceEncoding}
              onValueChange={(value) => onSourceEncodingChange(value as SubtitleSourceEncoding)}
              disabled={convertPending}
            >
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
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={convertPending}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={onConfirm} disabled={!subtitle || convertPending}>
            {convertPending ? <SpinnerIcon className="h-4 w-4" /> : null}
            {convertPending ? t("conversion.converting") : t("conversion.convertToAss")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
