<script lang="ts">
  import type { Snippet } from "svelte";
  import { DropdownMenu } from "bits-ui";
  import { ChevronDown, Ellipsis, ExternalLink } from "@lucide/svelte";
  import { buttonVariants } from "@/components/ui/button";
  import { cn } from "@/lib/utils";
  import type { RowActionItem } from "../types";

  let {
    label,
    items,
    showLabel = false,
    triggerIcon,
    triggerClass,
    menuDirection = "down",
    disabled = false
  }: {
    label: string;
    items: RowActionItem[];
    showLabel?: boolean;
    triggerIcon?: Snippet;
    triggerClass?: string;
    menuDirection?: "up" | "down";
    disabled?: boolean;
  } = $props();

  let open = $state(false);
  $effect(() => {
    if (disabled) open = false;
  });
</script>

<DropdownMenu.Root bind:open>
  <DropdownMenu.Trigger
    class={cn(
      buttonVariants({ variant: "outline", size: showLabel ? "sm" : "icon-sm" }),
      "data-[state=open]:bg-selection data-[state=open]:text-selection-foreground",
      triggerClass
    )}
    aria-label={label}
    {disabled}
  >
    {#if showLabel}
      {label}
      <ChevronDown class="size-3.5 text-muted-foreground" aria-hidden="true" />
    {:else if triggerIcon}
      {@render triggerIcon()}
    {:else}
      <Ellipsis class="size-4" aria-hidden="true" />
    {/if}
  </DropdownMenu.Trigger>
  <DropdownMenu.Portal>
    <DropdownMenu.Content
      side={menuDirection === "up" ? "top" : "bottom"}
      align={showLabel ? "start" : "end"}
      sideOffset={6}
      collisionPadding={12}
      aria-label={label}
      class="z-[120] max-h-[min(22rem,var(--bits-floating-available-height))] min-w-40 max-w-[var(--bits-floating-available-width)] overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-[var(--shadow-menu)] outline-none data-[state=open]:animate-fade-in-fast"
    >
      {#each items as item, index (`${index}:${item.label}`)}
        {#if index > 0 && ((item.external && !items[index - 1].external) || item.destructive)}
          <DropdownMenu.Separator class="my-1 h-px bg-border" />
        {/if}
        <DropdownMenu.Item
          disabled={item.disabled}
          onSelect={() => item.onSelect?.()}
          class={cn(
            "flex min-h-9 cursor-default items-center justify-between gap-2 rounded-sm px-3 py-1.5 text-sm outline-none select-none wrap-anywhere pointer-coarse:min-h-10 data-disabled:cursor-not-allowed data-disabled:opacity-55",
            item.destructive
              ? "text-destructive-muted data-highlighted:bg-destructive-soft"
              : "data-highlighted:bg-surface-hover data-highlighted:text-foreground"
          )}
        >
          {#snippet child({ props })}
            {#if item.href && !item.disabled}
              <a {...props} href={item.href} target={item.external ? "_blank" : undefined} rel={item.external ? "noreferrer" : undefined}>
                {item.label}
                {#if item.external}<ExternalLink class="size-4 text-muted-foreground" aria-hidden="true" />{/if}
              </a>
            {:else}
              <div {...props}>{item.label}</div>
            {/if}
          {/snippet}
        </DropdownMenu.Item>
      {/each}
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
