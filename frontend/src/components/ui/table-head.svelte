<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLThAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLThAttributes & { children?: Snippet } = $props();
</script>

<th {...rest} class={cn("h-12 px-3 text-left align-middle text-xs font-sans font-medium text-foreground-muted", className)}>
  {@render children?.()}
</th>
