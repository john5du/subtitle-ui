<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: Snippet } = $props();
</script>

<div
  {...rest}
  class={cn(
    "relative flex shrink-0 flex-col space-y-1 border-b border-border/70 bg-sidebar/85 px-5 py-3.5 text-left backdrop-blur-xl sm:px-6 sm:py-4",
    className
  )}
>
  {@render children?.()}
</div>
