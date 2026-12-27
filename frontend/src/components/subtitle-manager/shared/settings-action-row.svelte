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
    "flex items-center justify-between gap-2 px-3 py-1.5 sm:gap-3 sm:px-4 lg:py-3.5",
    settingsRowMinClassName,
    !bare && "surface-panel",
    className
  )}
>
  <p class="min-w-0 shrink text-sm font-medium text-foreground">{label}</p>
  <div class="flex min-w-0 shrink-0 items-center gap-2">
    {@render children?.()}
  </div>
</div>
