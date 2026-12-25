<script lang="ts">
  import type { Snippet } from "svelte";
  import type { TabsListProps } from "bits-ui";
  import { Tabs as TabsPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: TabsListProps & { class?: string; children?: Snippet } = $props();
</script>

<TabsPrimitive.List
  {...rest}
  class={cn("inline-flex min-h-9 items-center justify-center rounded-full border border-border bg-surface-subtle p-1 text-foreground-muted", className)}
>
  {@render children?.()}
</TabsPrimitive.List>
