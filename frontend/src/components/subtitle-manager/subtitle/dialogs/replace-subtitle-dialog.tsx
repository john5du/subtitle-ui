import { Pencil } from "lucide-react";

import type { Subtitle } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogBody,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { DialogHelpTip } from "@/components/ui/dialog-help-tip";

interface ReplaceSubtitleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subtitle: Subtitle | null;
  newFileName: string;
  replacePending: boolean;
  onConfirm: () => void;
}

export function ReplaceSubtitleDialog({
  open,
  onOpenChange,
  subtitle,
  newFileName,
  replacePending,
  onConfirm
}: ReplaceSubtitleDialogProps) {
  const { t } = useI18n();
  const backupNote = t("details.replaceSubtitleBackupNote");

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning-muted ring-1 ring-warning-border">
              <Pencil className="h-4 w-4" aria-hidden />
            </span>
            <AlertDialogTitle className="flex items-center gap-1.5">
              <span>{t("details.replaceSubtitleTitle")}</span>
              <DialogHelpTip text={backupNote} />
            </AlertDialogTitle>
          </div>
        </AlertDialogHeader>
        <AlertDialogBody>
          <AlertDialogDescription>
            {t("details.replaceSubtitleDescription", {
              current: subtitle?.fileName ?? "-",
              next: newFileName
            })}
          </AlertDialogDescription>
        </AlertDialogBody>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={replacePending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
            disabled={replacePending}
          >
            {replacePending ? t("common.replacing") : t("common.replace")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
