<script lang="ts">
  import type { Snippet } from "svelte";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";
  import { setAlertDialogContext } from "./alert-dialog-context";

  let {
    open = $bindable(false),
    onOpenChange,
    children
  }: { open?: boolean; onOpenChange?: (open: boolean) => void; children?: Snippet } = $props();

  function handleOpenChange(next: boolean) {
    open = next;
    onOpenChange?.(next);
  }

  setAlertDialogContext({
    close() {
      if (!open) return;
      handleOpenChange(false);
    }
  });
</script>

<AlertDialogPrimitive.Root
  open={open}
  onOpenChange={handleOpenChange}
>
  {@render children?.()}
</AlertDialogPrimitive.Root>
