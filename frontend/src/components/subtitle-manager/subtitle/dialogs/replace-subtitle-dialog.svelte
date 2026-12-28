<script lang="ts">
  import { Pencil } from "@lucide/svelte";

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

  let { open, onOpenChange, subtitle, newFileName, replacePending, onConfirm }: ReplaceSubtitleDialogProps = $props();

  const i18n = useI18n();

  function handleOpenChange(next: boolean) {
    if (!next && replacePending) return;
    onOpenChange(next);
  }

  const backupNote = $derived(i18n.t("details.replaceSubtitleBackupNote"));
</script>

<AlertDialog {open} onOpenChange={handleOpenChange}>
  <AlertDialogContent size="sm">
    <AlertDialogHeader>
      <div class="flex items-center gap-2.5">
        <Pencil class="h-4 w-4 shrink-0 text-destructive-muted" aria-hidden="true" />
        <AlertDialogTitle class="flex items-center gap-1.5">
          <span>{i18n.t("details.replaceSubtitleTitle")}</span>
          <DialogHelpTip text={backupNote} />
        </AlertDialogTitle>
      </div>
    </AlertDialogHeader>
    <AlertDialogBody>
      <AlertDialogDescription>
        {i18n.t("details.replaceSubtitleDescription", {
          current: subtitle?.fileName ?? "-",
          next: newFileName
        })}
      </AlertDialogDescription>
    </AlertDialogBody>
    <AlertDialogFooter>
      <AlertDialogCancel disabled={replacePending}>{i18n.t("common.cancel")}</AlertDialogCancel>
      <AlertDialogAction
        onclick={(event) => {
          event.preventDefault();
          onConfirm();
        }}
        disabled={replacePending}
      >
        {replacePending ? i18n.t("common.replacing") : i18n.t("common.replace")}
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
