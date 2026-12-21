<script lang="ts">
  import type { Snippet } from "svelte";
  import { Select as SelectPrimitive } from "bits-ui";
  let { placeholder, children, class: className }: { placeholder?: string; children?: Snippet; class?: string } = $props();
</script>

{#if children}
  <SelectPrimitive.Value {placeholder} class={className}>
    {@render children()}
  </SelectPrimitive.Value>
{:else}
  <SelectPrimitive.Value {placeholder} class={className} />
{/if}
