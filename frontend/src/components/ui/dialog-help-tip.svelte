<script lang="ts">
  import type { Snippet } from "svelte";
  import { Popover as PopoverPrimitive } from "bits-ui";
  import { CircleExclamationPoint } from "@lucide/svelte";
  import { cn } from "@/lib/utils";

  type Props = {
    text: string;
    label?: string;
    class?: string;
    variant?: "help" | "status";
    icon?: Snippet;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    children?: Snippet;
  };

  let {
    text,
    label,
    class: className,
    variant = "help",
    icon,
    open = $bindable(false),
    onOpenChange,
    children
  }: Props = $props();

  const isStatus = $derived(variant === "status");
</script>

<PopoverPrimitive.Root
  bind:open
  onOpenChange={(next) => {
    open = next;
    onOpenChange?.(next);
  }}
>
  <PopoverPrimitive.Trigger
    type="button"
    class={cn(
      "surface-transition focus-ring inline-flex items-center justify-center",
      isStatus
        ? "h-7 w-7 rounded-full hover:bg-surface-subtle"
        : "ui-control h-5 w-5 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:focus-visible:-outline-offset-2",
      open && (isStatus ? "bg-surface-subtle" : "bg-muted text-foreground"),
      className
    )}
    aria-label={label ?? text}
  >
    {#if icon}{@render icon()}{:else}<CircleExclamationPoint class="h-3.5 w-3.5" aria-hidden="true" />{/if}
  </PopoverPrimitive.Trigger>
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      side={isStatus ? "bottom" : "top"}
      align={isStatus ? "end" : "center"}
      sideOffset={8}
      collisionPadding={8}
      trapFocus={false}
      onOpenAutoFocus={(event) => event.preventDefault()}
      class={cn(
        "z-[200] rounded-xl border border-border bg-popover px-3 text-left text-xs font-normal text-popover-foreground shadow-[var(--shadow-menu)]",
        "max-w-[min(20rem,92vw)] max-h-[var(--bits-floating-available-height)] overflow-y-auto wrap-anywhere leading-relaxed",
        isStatus ? "py-2" : "py-2.5"
      )}
    >
      {#if children}
        {@render children()}
      {:else}
        <p class="whitespace-pre-wrap">{text}</p>
      {/if}
    </PopoverPrimitive.Content>
  </PopoverPrimitive.Portal>
</PopoverPrimitive.Root>
