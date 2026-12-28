<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLTableRowElement> & { children?: Snippet } = $props();
</script>

<tr {...rest} class={cn("surface-transition border-b border-border data-[state=selected]:bg-selection/55", className)}>
  {@render children?.()}
</tr>
