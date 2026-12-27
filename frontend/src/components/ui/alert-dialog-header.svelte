<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: Snippet } = $props();
</script>

<div
  {...rest}
  class={cn(
    "relative flex shrink-0 flex-col space-y-1 border-b border-border bg-sidebar px-4 py-3 text-left sm:px-6 lg:py-4",
    className
  )}
>
  {@render children?.()}
</div>
