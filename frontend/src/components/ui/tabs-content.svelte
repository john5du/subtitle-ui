<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TabsContentProps } from "bits-ui";
  import { Tabs as TabsPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: TabsContentProps & { class?: string; children?: Snippet } = $props();
</script>

<TabsPrimitive.Content {...rest} class={cn("focus-ring-inset mt-2", className)}>
  {@render children?.()}
</TabsPrimitive.Content>
