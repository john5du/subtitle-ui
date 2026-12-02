import { Info } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import type { Subtitle } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";

import { getSubtitleSourceDetail, parseSourceDetailLines } from "./source-utils";

type SubtitleSourceDetailButtonProps = {
  subtitle: Subtitle;
  sourceLabel: string;
  className?: string;
};

export function SubtitleSourceDetailButton({ subtitle, sourceLabel, className }: SubtitleSourceDetailButtonProps) {
  const { t } = useI18n();
  const detail = getSubtitleSourceDetail(subtitle);
  const lines = parseSourceDetailLines(detail);

  if (!detail || lines.length === 0) {
    return null;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("h-6 w-6 shrink-0 p-0 text-muted-foreground hover:text-foreground", className)}
          title={t("details.sourceDetail")}
          aria-label={t("details.sourceDetail")}
        >
          <Info className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent size="sm">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <Info className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="pr-0">{t("details.sourceDetailTitle")}</DialogTitle>
              <DialogDescription className="truncate">{sourceLabel}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogBody>
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t("details.sourceDetail")}
            </p>
            <div className="surface-panel space-y-2 break-all rounded-xl p-3.5 font-mono text-xs leading-relaxed text-foreground">
              {lines.map((line, index) =>
                line.href ? (
                  <a
                    key={`${index}-${line.text}`}
                    href={line.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-primary underline-offset-2 hover:underline"
                  >
                    {line.text}
                  </a>
                ) : (
                  <p key={`${index}-${line.text}`}>{line.text}</p>
                )
              )}
            </div>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
