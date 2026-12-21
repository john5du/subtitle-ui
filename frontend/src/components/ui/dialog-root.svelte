<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog as DialogPrimitive } from "bits-ui";

  let {
    open = $bindable(false),
    onOpenChange,
    children
  }: { open?: boolean; onOpenChange?: (open: boolean) => void; children?: Snippet } = $props();
</script>

<DialogPrimitive.Root
  open={open}
  onOpenChange={(next) => {
    open = next;
    onOpenChange?.(next);
  }}
>
  {@render children?.()}
</DialogPrimitive.Root>
