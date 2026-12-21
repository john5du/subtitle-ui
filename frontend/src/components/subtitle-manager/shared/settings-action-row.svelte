<script lang="ts">
  import type { Snippet } from "svelte";
  import { settingsRowMinClassName } from "@/components/ui/control-sizes";
  import { cn } from "@/lib/utils";
  let {
    label,
    children,
    class: className,
    bare = false
  }: { label: string; children?: Snippet; class?: string; bare?: boolean } = $props();
</script>

<div
  class={cn(
    "flex flex-col items-stretch justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center",
    settingsRowMinClassName,
    !bare && "surface-panel",
    className
  )}
>
  <p class="min-w-0 shrink text-sm font-semibold text-foreground">{label}</p>
  <div class="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0">
    {@render children?.()}
  </div>
</div>
