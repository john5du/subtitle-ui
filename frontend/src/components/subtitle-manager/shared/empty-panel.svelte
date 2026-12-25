<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "@/lib/utils";
  let { children, class: className, padded = true }: { children?: Snippet; class?: string; padded?: boolean } = $props();
</script>

<div
  class={cn(
    "rounded-card border border-dashed border-border bg-card/60 text-center text-sm text-muted-foreground",
    padded ? "flex min-h-[var(--panel-min-h)] items-center justify-center p-6" : "px-6 py-12",
    className
  )}
>
  {@render children?.()}
</div>
