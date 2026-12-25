<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog as DialogPrimitive } from "bits-ui";

  let {
    open = $bindable(false),
    onOpenChange,
    children
  }: { open?: boolean; onOpenChange?: (open: boolean) => void; children?: Snippet } = $props();

  function handleOpenChange(next: boolean) {
    if (onOpenChange) {
      onOpenChange(next);
      return;
    }
    open = next;
  }
</script>

<DialogPrimitive.Root bind:open={() => open, handleOpenChange}>
  {@render children?.()}
</DialogPrimitive.Root>
