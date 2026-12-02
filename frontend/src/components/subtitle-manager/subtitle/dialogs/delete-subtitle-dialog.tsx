import { Trash2 } from "lucide-react";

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

interface DeleteSubtitleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subtitle: Subtitle;
  deletePending: boolean;
  onConfirm: () => void;
}

export function DeleteSubtitleDialog({
  open,
  onOpenChange,
  subtitle,
  deletePending,
  onConfirm
}: DeleteSubtitleDialogProps) {
  const { t } = useI18n();

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
              <Trash2 className="h-4 w-4" aria-hidden />
            </span>
            <AlertDialogTitle>{t("details.deleteSubtitleTitle")}</AlertDialogTitle>
          </div>
        </AlertDialogHeader>
        <AlertDialogBody>
          <AlertDialogDescription>
            {t("details.deleteSubtitleDescription", { name: subtitle.fileName })}
          </AlertDialogDescription>
        </AlertDialogBody>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deletePending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
            disabled={deletePending}
          >
            {deletePending ? t("common.deleting") : t("common.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
