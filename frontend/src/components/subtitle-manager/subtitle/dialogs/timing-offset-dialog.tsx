import { Clock, FileText } from "lucide-react";

import type { Subtitle } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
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

import { SpinnerIcon } from "../../shared/pending-state";

const MAX_OFFSET_SECONDS = 12 * 60 * 60;
const OFFSET_PRESETS = [-5, -1, -0.5, 0.5, 1, 5];

interface TimingOffsetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subtitle: Subtitle | null;
  offsetSeconds: string;
  onOffsetSecondsChange: (value: string) => void;
  offsetPending: boolean;
  onConfirm: (offsetMs: number) => void;
}

function parseOffsetSecondsToMilliseconds(value: string) {
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  const seconds = Number(trimmed);
  if (!Number.isFinite(seconds)) {
    return null;
  }
  const offsetMs = Math.round(seconds * 1000);
  if (offsetMs === 0 || Math.abs(offsetMs) > MAX_OFFSET_SECONDS * 1000) {
    return null;
  }
  return offsetMs;
}

function formatPresetLabel(seconds: number) {
  return `${seconds > 0 ? "+" : ""}${seconds}s`;
}

export function TimingOffsetDialog({
  open,
  onOpenChange,
  subtitle,
  offsetSeconds,
  onOffsetSecondsChange,
  offsetPending,
  onConfirm
}: TimingOffsetDialogProps) {
  const { t } = useI18n();
  const offsetMs = parseOffsetSecondsToMilliseconds(offsetSeconds);
  const contextText = t("timing.offsetDescription", { name: subtitle?.fileName ?? "-" });
  const helpText = `${t("timing.offsetHint")}\n${t("timing.offsetBackupNote")}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <div className="flex items-center gap-3 pr-10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
              <Clock className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitleWithHelp title={t("timing.offsetTitle")} help={helpText} description={contextText} className="pr-0" />
            </div>
          </div>
        </DialogHeader>

        <DialogBody>
          <div className="surface-panel flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted-foreground">
            <FileText className="h-3.5 w-3.5 shrink-0 text-primary/80" aria-hidden />
            <span className="truncate font-mono text-foreground/90" title={subtitle?.fileName || undefined}>
              {subtitle?.fileName ?? "-"}
            </span>
          </div>

          <div className="surface-panel space-y-3 rounded-xl p-3.5">
            <label className="block space-y-2 text-xs">
              <span className="font-medium text-muted-foreground">{t("timing.offsetSecondsLabel")}</span>
              <Input
                size="sm"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={-MAX_OFFSET_SECONDS}
                max={MAX_OFFSET_SECONDS}
                value={offsetSeconds}
                onChange={(event) => onOffsetSecondsChange(event.target.value)}
                disabled={offsetPending}
              />
            </label>

            <div className="flex flex-wrap gap-1.5">
              {OFFSET_PRESETS.map((seconds) => {
                const active = offsetSeconds.trim() === String(seconds);
                return (
                  <button
                    key={seconds}
                    type="button"
                    disabled={offsetPending}
                    onClick={() => onOffsetSecondsChange(String(seconds))}
                    className={cn(
                      "ui-control surface-transition focus-ring-inset inline-flex h-8 items-center rounded-lg border px-2.5 font-mono text-xs font-medium disabled:pointer-events-none disabled:opacity-50",
                      active
                        ? "border-primary/30 bg-selection text-selection-foreground shadow-sm"
                        : "border-border bg-surface-subtle/60 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                    )}
                  >
                    {formatPresetLabel(seconds)}
                  </button>
                );
              })}
            </div>

            {offsetSeconds.trim() && !offsetMs ? (
              <p className="text-xs text-destructive-muted">{t("timing.invalidOffset")}</p>
            ) : null}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={offsetPending}>
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!subtitle || !offsetMs || offsetPending}
            onClick={() => {
              if (offsetMs) {
                onConfirm(offsetMs);
              }
            }}
          >
            {offsetPending ? <SpinnerIcon className="h-4 w-4" /> : null}
            {offsetPending ? t("timing.offsetting") : t("timing.applyOffset")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
