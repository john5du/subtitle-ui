<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLTableSectionElement> & { children?: Snippet } = $props();
</script>

<tbody {...rest} class={cn("[&_tr:last-child]:border-0", className)}>
  {@render children?.()}
</tbody>
