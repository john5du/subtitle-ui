"use client";

import type { ChangeEvent, ReactNode } from "react";
import { Captions, Clock, Eye, FileCode2, Languages, Pencil, Trash2 } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { subtitleLanguageDisplayText } from "@/lib/subtitle-language";
import type { PendingSubtitleAction, Subtitle } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { rowActionIconClassName } from "@/components/ui/control-sizes";

import { RowActionsMenu } from "../shared/row-actions-menu";
import { SpinnerIcon } from "../shared/pending-state";
import { SubtitleSourceDetailButton } from "./source-detail-button";
import { formatSubtitleSourceLabel } from "./source-utils";
import {
  ACCEPTED_SUBTITLE_UPLOAD_TYPES,
  formatSubtitleSize,
  isSRTSubtitle,
  isTimingOffsetSupported
} from "./use-subtitle-file-workflow";

/** Re-export for movie drawer bulk action buttons. */
export const subtitleRowActionIconClassName = rowActionIconClassName;

export interface SubtitleTrackCardProps {
  subtitle: Subtitle;
  busy: boolean;
  subtitleAction?: PendingSubtitleAction | null;
  formatTime: (value: string | undefined | null) => string;
  replaceInputRef: (node: HTMLInputElement | null) => void;
  onReplaceFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onPreview: () => void;
  onReplaceClick: () => void;
  onConvert: () => void;
  onOffset: () => void;
  onDelete: () => void;
  deleteDialog?: ReactNode;
  className?: string;
}

export function SubtitleTrackCard({
  subtitle,
  busy,
  subtitleAction,
  formatTime,
  replaceInputRef,
  onReplaceFileChange,
  onPreview,
  onReplaceClick,
  onConvert,
  onOffset,
  onDelete,
  deleteDialog,
  className
}: SubtitleTrackCardProps) {
  const { t } = useI18n();
  const replacePending = subtitleAction?.kind === "replace" && subtitleAction.subtitleId === subtitle.id;
  const convertPending = subtitleAction?.kind === "convert" && subtitleAction.subtitleId === subtitle.id;
  const offsetPending = subtitleAction?.kind === "offset" && subtitleAction.subtitleId === subtitle.id;
  const deletePending = subtitleAction?.kind === "delete" && subtitleAction.subtitleId === subtitle.id;
  const rowBusy = replacePending || convertPending || offsetPending || deletePending;
  const sourceText = formatSubtitleSourceLabel(subtitle, t);
  const canConvert = isSRTSubtitle(subtitle);
  const canOffset = isTimingOffsetSupported(subtitle);

  const moreItems = [
    ...(canConvert
      ? [
          {
            label: convertPending ? t("conversion.converting") : t("conversion.convertToAss"),
            disabled: busy || rowBusy,
            onSelect: onConvert
          }
        ]
      : []),
    ...(canOffset
      ? [
          {
            label: offsetPending ? t("timing.offsetting") : t("timing.offset"),
            disabled: busy || rowBusy,
            onSelect: onOffset
          }
        ]
      : []),
    {
      label: deletePending ? t("common.deleting") : t("common.delete"),
      destructive: true,
      disabled: busy || rowBusy,
      onSelect: onDelete
    }
  ];

  return (
    <article
      aria-busy={rowBusy || undefined}
      className={cn(
        "surface-panel surface-transition p-4 hover:border-border/90 hover:bg-card/95",
        rowBusy && "is-pending",
        className
      )}
    >
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
          <Captions className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <p
              className="min-w-0 flex-1 break-all text-sm font-semibold leading-snug text-foreground"
              title={subtitle.fileName || undefined}
            >
              {subtitle.fileName}
            </p>
            <Badge variant="secondary" className="shrink-0 font-mono text-[11px] uppercase">
              {subtitle.format || "-"}
            </Badge>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium text-foreground/90" title={subtitle.language || undefined}>
              <Languages className="h-3.5 w-3.5 text-primary/80" />
              {subtitleLanguageDisplayText(subtitle.language, t)}
            </span>
            <span className="text-border" aria-hidden>·</span>
            <div className="flex min-w-0 items-center gap-1">
              <span className="min-w-0 truncate" title={sourceText}>
                {sourceText}
              </span>
              <SubtitleSourceDetailButton subtitle={subtitle} sourceLabel={sourceText} />
            </div>
            <span className="text-border" aria-hidden>·</span>
            <span className="font-mono">{formatSubtitleSize(subtitle.size)}</span>
            <span className="text-border" aria-hidden>·</span>
            <span>{formatTime(subtitle.modTime)}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          ref={replaceInputRef}
          type="file"
          accept={ACCEPTED_SUBTITLE_UPLOAD_TYPES}
          className="hidden"
          tabIndex={-1}
          aria-hidden
          onChange={onReplaceFileChange}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2.5 text-xs"
          disabled={busy || rowBusy}
          onClick={onPreview}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{t("common.preview")}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2.5 text-xs"
          disabled={busy || rowBusy}
          onClick={onReplaceClick}
        >
          {replacePending ? <SpinnerIcon className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
          <span>{replacePending ? t("common.replacing") : t("common.replace")}</span>
        </Button>

        {canConvert ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden h-8 gap-1.5 px-2.5 text-xs sm:inline-flex"
            disabled={busy || rowBusy}
            onClick={onConvert}
          >
            {convertPending ? <SpinnerIcon className="h-3.5 w-3.5" /> : <FileCode2 className="h-3.5 w-3.5" />}
            <span>{convertPending ? t("conversion.converting") : t("conversion.convertToAss")}</span>
          </Button>
        ) : null}

        {canOffset ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden h-8 gap-1.5 px-2.5 text-xs sm:inline-flex"
            disabled={busy || rowBusy}
            onClick={onOffset}
          >
            {offsetPending ? <SpinnerIcon className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
            <span>{offsetPending ? t("timing.offsetting") : t("timing.offset")}</span>
          </Button>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="ml-auto hidden h-8 gap-1.5 px-2.5 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted sm:inline-flex"
          disabled={busy || rowBusy}
          onClick={onDelete}
        >
          {deletePending ? <SpinnerIcon className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
          <span>{deletePending ? t("common.deleting") : t("common.delete")}</span>
        </Button>

        <div className="ml-auto sm:hidden">
          <RowActionsMenu
            label={t("common.actions")}
            items={moreItems}
            triggerClassName={subtitleRowActionIconClassName}
            disabled={busy || rowBusy}
            menuDirection="up"
          />
        </div>
      </div>

      {deleteDialog}
    </article>
  );
}
