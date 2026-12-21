<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TabsTriggerProps } from "bits-ui";
  import { Tabs as TabsPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: TabsTriggerProps & { class?: string; children?: Snippet } = $props();
</script>

<TabsPrimitive.Trigger
  {...rest}
  class={cn(
    "ui-control surface-transition focus-ring inline-flex items-center justify-center whitespace-nowrap rounded-md border border-transparent px-3 py-1.5 text-sm font-sans font-medium data-[state=active]:bg-selection data-[state=active]:text-selection-foreground",
    className
  )}
>
  {@render children?.()}
</TabsPrimitive.Trigger>
