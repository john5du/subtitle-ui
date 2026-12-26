<script lang="ts">
  import type { Snippet } from "svelte";
  import type { SelectItemProps } from "bits-ui";
  import { Select as SelectPrimitive } from "bits-ui";
  import { Check } from "@lucide/svelte";
  import { cn } from "@/lib/utils";

  let {
    class: className,
    children,
    label,
    value,
    ...rest
  }: SelectItemProps & { class?: string; label?: string; children?: Snippet } = $props();
</script>

<SelectPrimitive.Item
  {value}
  label={label ?? value}
  {...rest}
  class={cn(
    "group/item relative flex w-full cursor-default wrap-anywhere select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-surface-hover focus:text-foreground [&[data-highlighted]]:bg-surface-hover [&[data-highlighted]]:text-foreground [&[data-selected]]:bg-selection [&[data-selected]]:text-selection-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
    className
  )}
>
  <span class="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
    <Check class="hidden h-4 w-4 group-data-[selected]/item:block" />
  </span>
  {@render children?.()}
</SelectPrimitive.Item>
