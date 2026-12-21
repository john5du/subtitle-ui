<script lang="ts">
  import type { Snippet } from "svelte";
  import { Tabs as TabsPrimitive } from "bits-ui";
  let {
    value = $bindable(""),
    onValueChange,
    children
  }: { value?: string; onValueChange?: (value: string) => void; children?: Snippet } = $props();
</script>

<TabsPrimitive.Root bind:value onValueChange={onValueChange}>
  {@render children?.()}
</TabsPrimitive.Root>
