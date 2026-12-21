<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: Snippet } = $props();
</script>

<div
  {...rest}
  class={cn(
    "flex shrink-0 flex-col-reverse gap-2 border-t border-border/70 bg-sidebar/75 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-end sm:gap-2 sm:px-6 sm:py-3.5",
    className
  )}
>
  {@render children?.()}
</div>
