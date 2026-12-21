<script lang="ts">
  import type { Snippet } from "svelte";
  import { Select as SelectPrimitive } from "bits-ui";

  let {
    value = $bindable(""),
    onValueChange,
    disabled = false,
    items,
    children
  }: {
    value?: string;
    onValueChange?: (value: string) => void;
    disabled?: boolean;
    items?: { value: string; label: string; disabled?: boolean }[];
    children?: Snippet;
  } = $props();
</script>

<SelectPrimitive.Root
  type="single"
  bind:value
  onValueChange={onValueChange}
  {disabled}
  {items}
>
  {@render children?.()}
</SelectPrimitive.Root>
