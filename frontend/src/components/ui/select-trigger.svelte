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
    "ui-control surface-transition focus-ring-inset flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-foreground-subtle hover:bg-surface-subtle/40 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-55 [&>span]:min-w-0 [&>span]:truncate",
    "h-9 py-1.5",
    size === "default" && "lg:h-10 lg:py-2",
    className
  )}
>
  {@render children?.()}
  <ChevronDown class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
</SelectPrimitive.Trigger>
