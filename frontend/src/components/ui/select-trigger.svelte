<script lang="ts">
  import type { Snippet } from "svelte";
  import type { SelectTriggerProps } from "bits-ui";
  import { Select as SelectPrimitive } from "bits-ui";
  import { ChevronDown } from "@lucide/svelte";
  import { cn } from "@/lib/utils";

  let {
    class: className,
    children,
    size = "default",
    ...rest
  }: SelectTriggerProps & { class?: string; size?: "default" | "sm"; children?: Snippet } = $props();
</script>

<SelectPrimitive.Trigger
  {...rest}
  class={cn(
    "ui-control focus-ring flex w-full items-center justify-between rounded-md border border-input bg-card px-3 text-sm placeholder:text-foreground-subtle aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
    size === "sm" ? "h-9 py-1.5" : "h-10 py-2",
    className
  )}
>
  {@render children?.()}
  <ChevronDown class="h-4 w-4 opacity-50" />
</SelectPrimitive.Trigger>
