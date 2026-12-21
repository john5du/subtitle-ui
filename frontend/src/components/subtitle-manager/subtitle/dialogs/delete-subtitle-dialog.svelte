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
  let dialogOpen = $state(false);

  $effect.pre(() => {
    dialogOpen = open;
  });

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    dialogOpen = open;
  }
</script>

<AlertDialog bind:open={dialogOpen} onOpenChange={handleOpenChange}>
  <AlertDialogContent size="sm">
    <AlertDialogHeader>
      <div class="flex items-center gap-3">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
          <Trash class="h-4 w-4" aria-hidden="true" />
        </span>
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
