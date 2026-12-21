<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLTableAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, containerClass, children, ...rest }: HTMLTableAttributes & { containerClass?: string; children?: Snippet } = $props();
</script>

<div class={cn("relative w-full overflow-x-auto rounded-md border border-border", containerClass)}>
  <table {...rest} class={cn("w-full caption-bottom text-sm", className)}>
    {@render children?.()}
  </table>
</div>
