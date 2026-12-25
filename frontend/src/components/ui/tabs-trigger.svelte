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
    "ui-control surface-transition focus-ring-inset inline-flex items-center justify-center whitespace-nowrap rounded-full border border-transparent px-3.5 py-1.5 text-sm font-sans font-medium data-[state=active]:border-border data-[state=active]:bg-card data-[state=active]:text-foreground",
    className
  )}
>
  {@render children?.()}
</TabsPrimitive.Trigger>
