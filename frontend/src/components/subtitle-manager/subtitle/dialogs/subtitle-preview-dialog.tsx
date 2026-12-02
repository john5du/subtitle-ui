import { AlertCircle, Captions, FileText } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

import { EmptyPanel } from "../../shared/empty-panel";
import { InlinePending } from "../../shared/pending-state";
import { SUBTITLE_PREVIEW_CHAR_LIMIT } from "../preview-utils";

interface SubtitlePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  previewTitle: string;
  previewStatus: "idle" | "loading" | "success" | "error" | "empty";
  previewError: string;
  previewContent: string;
  previewEncoding: string;
  previewTruncated: boolean;
}

export function SubtitlePreviewDialog({
  open,
  onOpenChange,
  previewTitle,
  previewStatus,
  previewError,
  previewContent,
  previewEncoding,
  previewTruncated
}: SubtitlePreviewDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <Captions className="h-4 w-4" aria-hidden />
            </span>
            <DialogTitle className="truncate pr-0" title={previewTitle || undefined}>
              {t("details.previewTitle", { name: previewTitle || "-" })}
            </DialogTitle>
          </div>
        </DialogHeader>

        <DialogBody className="overflow-hidden">
          <section className="surface-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
            {previewStatus === "success" ? (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-sidebar/45 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden />
                  <span className="truncate font-mono" title={previewTitle || undefined}>
                    {previewTitle || "-"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {previewEncoding ? (
                    <Badge variant="secondary" className="font-mono text-[11px] uppercase">
                      {previewEncoding}
                    </Badge>
                  ) : null}
                  {previewTruncated ? (
                    <Badge variant="warning" className="text-[11px]">
                      {t("details.previewTruncated", { count: SUBTITLE_PREVIEW_CHAR_LIMIT })}
                    </Badge>
                  ) : null}
                </div>
              </div>
            ) : null}

            {previewStatus === "loading" && (
              <div className="flex min-h-0 flex-1 items-center justify-center p-6">
                <InlinePending label={t("details.previewLoading")} />
              </div>
            )}

            {previewStatus === "error" && (
              <div className="flex min-h-0 flex-1 items-center justify-center p-6">
                <div className="surface-status-destructive flex max-w-lg items-start gap-2.5 rounded-xl border px-4 py-3 text-sm">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span className="break-words">{t("details.previewFailed", { error: previewError || "-" })}</span>
                </div>
              </div>
            )}

            {previewStatus === "empty" && (
              <div className="flex min-h-0 flex-1 items-center justify-center p-6">
                <EmptyPanel className="min-h-0 border-0 bg-transparent" padded={false}>
                  {t("details.previewEmpty")}
                </EmptyPanel>
              </div>
            )}

            {previewStatus === "success" && (
              <ScrollArea className="min-h-0 flex-1">
                <pre className="whitespace-pre-wrap break-words p-4 font-mono text-xs leading-6 text-foreground/95 sm:p-5">
                  {previewContent}
                </pre>
              </ScrollArea>
            )}
          </section>
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
