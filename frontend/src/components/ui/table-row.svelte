<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLTableRowElement> & { children?: Snippet } = $props();
</script>

<tr {...rest} class={cn("surface-transition border-b border-border hover:bg-surface-strong data-[state=selected]:bg-selection", className)}>
  {@render children?.()}
</tr>
