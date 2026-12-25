<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";

  type Props = Omit<HTMLButtonAttributes, "onchange"> & {
    checked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
    class?: string;
  };

  let {
    class: className,
    checked = false,
    onCheckedChange,
    disabled,
    onclick,
    ...rest
  }: Props = $props();
</script>

<button
  type="button"
  role="switch"
  aria-checked={checked}
  {disabled}
  {...rest}
  class={cn(
    "ui-switch focus-ring inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50",
    className
  )}
  onclick={(event) => {
    onclick?.(event);
    if (disabled || event.defaultPrevented) return;
    onCheckedChange?.(!checked);
  }}
>
  <span
    aria-hidden="true"
    class={cn(
      "surface-transition pointer-events-none flex h-7 w-12 items-center rounded-full p-1",
      checked ? "bg-primary" : "bg-surface-subtle ring-1 ring-inset ring-input"
    )}
  >
    <span
      class={cn(
        "h-5 w-5 rounded-full shadow-sm transition-transform",
        checked ? "translate-x-5 bg-primary-foreground" : "bg-input"
      )}
    ></span>
  </span>
</button>
