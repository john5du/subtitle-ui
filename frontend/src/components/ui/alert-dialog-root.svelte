<script lang="ts">
  import type { Snippet } from "svelte";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";

  let {
    open = $bindable(false),
    onOpenChange,
    children
  }: { open?: boolean; onOpenChange?: (open: boolean) => void; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Root
  open={open}
  onOpenChange={(next) => {
    open = next;
    onOpenChange?.(next);
  }}
>
  {@render children?.()}
</AlertDialogPrimitive.Root>
