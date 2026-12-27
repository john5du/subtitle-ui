<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: Snippet } = $props();
</script>

<div
  {...rest}
  class={cn(
    "relative flex min-h-12 shrink-0 flex-col justify-center space-y-1 border-b border-border bg-sidebar px-4 py-1.5 text-left sm:min-h-14 sm:px-6 sm:py-3",
    className
  )}
>
  {@render children?.()}
</div>
