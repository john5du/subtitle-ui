<script lang="ts">
  import { Trash } from "@lucide/svelte";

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

  let { open, onOpenChange, subtitle, deletePending, onConfirm }: DeleteSubtitleDialogProps = $props();

  const i18n = useI18n();

  function handleOpenChange(next: boolean) {
    if (!next && deletePending) return;
    onOpenChange(next);
  }
</script>

<AlertDialog {open} onOpenChange={handleOpenChange}>
  <AlertDialogContent size="sm">
    <AlertDialogHeader>
      <div class="flex items-center gap-2.5">
        <Trash class="h-4 w-4 shrink-0 text-destructive-muted" aria-hidden="true" />
        <AlertDialogTitle>{i18n.t("details.deleteSubtitleTitle")}</AlertDialogTitle>
      </div>
    </AlertDialogHeader>
    <AlertDialogBody>
      <AlertDialogDescription>
        {i18n.t("details.deleteSubtitleDescription", { name: subtitle.fileName })}
      </AlertDialogDescription>
    </AlertDialogBody>
    <AlertDialogFooter>
      <AlertDialogCancel disabled={deletePending}>{i18n.t("common.cancel")}</AlertDialogCancel>
      <AlertDialogAction
        onclick={(event) => {
          event.preventDefault();
          onConfirm();
        }}
        disabled={deletePending}
      >
        {deletePending ? i18n.t("common.deleting") : i18n.t("common.delete")}
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
