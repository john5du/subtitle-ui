<script module lang="ts">
  let activeMenuCloser: (() => void) | null = null;
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import { ExternalLink, Ellipsis } from "@lucide/svelte";
  import { Button } from "@/components/ui/button";
  import { cn } from "@/lib/utils";
  import { portalAttachment } from "@/lib/portal";
  import type { RowActionItem } from "../types";

  let {
    label,
    items,
    triggerIcon,
    triggerClass,
    menuDirection = "down",
    disabled = false
  }: {
    label: string;
    items: RowActionItem[];
    triggerIcon?: Snippet;
    triggerClass?: string;
    menuDirection?: "up" | "down";
    disabled?: boolean;
  } = $props();

  let open = $state(false);
  let withinDialog = $state(false);
  let resolvedDirection = $state<"up" | "down">(untrack(() => menuDirection));
  let menuMaxHeight = $state(240);
  let menuPosition = $state<{ left: number; top?: number; bottom?: number; width: number } | null>(null);
  let containerEl = $state<HTMLDivElement | null>(null);
  let triggerEl = $state<HTMLButtonElement | null>(null);
  let menuEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    if (disabled && open) open = false;
  });

  $effect(() => {
    if (!open) return;

    const closeSelf = () => {
      open = false;
    };
    if (activeMenuCloser && activeMenuCloser !== closeSelf) {
      activeMenuCloser();
    }
    activeMenuCloser = closeSelf;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (!containerEl?.contains(target) && !menuEl?.contains(target)) {
        open = false;
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        open = false;
        triggerEl?.focus();
      }
    }
    document.addEventListener("mousedown", handlePointerDown, true);
    window.addEventListener("keydown", handleEscape, true);
    return () => {
      if (activeMenuCloser === closeSelf) {
        activeMenuCloser = null;
      }
      document.removeEventListener("mousedown", handlePointerDown, true);
      window.removeEventListener("keydown", handleEscape, true);
    };
  });

  $effect(() => {
    if (!open) {
      menuPosition = null;
      return;
    }
    const _itemCount = items.length;
    void _itemCount;

    function updateMenuPlacement() {
      const triggerRect = triggerEl?.getBoundingClientRect();
      if (!triggerRect) return;
      withinDialog = Boolean(containerEl?.closest("[data-dialog-content='true'],[data-alert-dialog-content='true']"));

      const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const margin = 12;
      const gap = 6;
      const minPreferredHeight = 150;
      const spaceAbove = Math.max(0, triggerRect.top - margin);
      const spaceBelow = Math.max(0, viewportHeight - triggerRect.bottom - margin);

      let nextDirection = menuDirection;
      if (nextDirection === "up" && spaceAbove < minPreferredHeight && spaceBelow > spaceAbove) nextDirection = "down";
      if (nextDirection === "down" && spaceBelow < minPreferredHeight && spaceAbove > spaceBelow) nextDirection = "up";

      const targetSpace = nextDirection === "up" ? spaceAbove : spaceBelow;
      const menuWidth = Math.min(
        Math.max(210, triggerRect.width, menuEl?.offsetWidth ?? 0),
        Math.max(210, viewportWidth - margin * 2)
      );
      const left = Math.min(Math.max(triggerRect.right - menuWidth, margin), viewportWidth - menuWidth - margin);
      const maxHeight = Math.max(120, Math.floor(targetSpace - gap));
      resolvedDirection = nextDirection;
      menuMaxHeight = maxHeight;
      menuPosition = {
        left,
        width: menuWidth,
        top: nextDirection === "down" ? Math.max(margin, triggerRect.bottom + gap) : undefined,
        bottom: nextDirection === "up" ? Math.max(margin, viewportHeight - triggerRect.top + gap) : undefined
      };
    }

    updateMenuPlacement();
    const raf = window.requestAnimationFrame(updateMenuPlacement);
    window.addEventListener("resize", updateMenuPlacement);
    window.addEventListener("scroll", updateMenuPlacement, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateMenuPlacement);
      window.removeEventListener("scroll", updateMenuPlacement, true);
    };
  });

  $effect(() => {
    if (!open) return;
    void withinDialog;
    const frame = requestAnimationFrame(() => {
      menuEl?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  });

  function handleMenuKeyDown(event: KeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const entries = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')
    );
    if (!entries.length) return;
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? entries.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + entries.length) % entries.length;
    entries[next]?.focus();
  }

  function selectItem(item: RowActionItem) {
    if (item.disabled) return;
    open = false;
    item.onSelect?.();
  }
</script>

{#snippet menuContent(style: string, className: string)}
  <div
    bind:this={menuEl}
    role="menu"
    tabindex="-1"
    aria-label={label}
    onkeydown={handleMenuKeyDown}
    {style}
    class={className}
  >
    {#each items as item, index (`${index}:${item.label}`)}
      {const showDivider = $derived(item.external && index > 0 && !items[index - 1]?.external)}
      {#if item.href && !item.disabled}
        <a
          href={item.href}
          role="menuitem"
          target={item.external ? "_blank" : undefined}
          rel={item.external ? "noreferrer" : undefined}
          class={cn(
            "focus-ring-inset rounded-sm surface-transition flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium text-popover-foreground hover:bg-surface-hover hover:text-popover-foreground",
            (showDivider || item.destructive) && "mt-1 border-t border-border pt-3",
            item.destructive && "text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
          )}
          onclick={() => (open = false)}
        >
          <span>{item.label}</span>
          {#if item.external}<ExternalLink class="h-4 w-4 text-popover-foreground/70" />{/if}
        </a>
      {:else}
        <button
          type="button"
          role="menuitem"
          disabled={item.disabled}
          class={cn(
            "focus-ring-inset rounded-sm surface-transition flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium text-popover-foreground hover:bg-surface-hover hover:text-popover-foreground disabled:cursor-not-allowed disabled:text-foreground-subtle disabled:opacity-60",
            (showDivider || item.destructive) && "mt-1 border-t border-border pt-3",
            item.destructive && "text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
          )}
          onclick={() => selectItem(item)}
        >
          <span>{item.label}</span>
        </button>
      {/if}
    {/each}
  </div>
{/snippet}

<div
  bind:this={containerEl}
  class="relative flex justify-end"
  onclick={(event) => event.stopPropagation()}
  onmousedown={(event) => event.stopPropagation()}
  role="presentation"
>
  <Button
    type="button"
    variant="outline"
    size="icon-sm"
    bind:ref={triggerEl}
    class={triggerClass}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-label={label}
    {disabled}
    onclick={() => (open = !open)}
  >
    {#if triggerIcon}{@render triggerIcon()}{:else}<Ellipsis class="h-4 w-4" />{/if}
  </Button>

  {#if open && withinDialog}
    {@render menuContent(
      `max-height: ${menuMaxHeight}px`,
      cn(
        "animate-fade-in-fast absolute right-0 z-[90] min-w-[210px] rounded-lg shadow-[var(--shadow-menu)] overflow-y-auto overscroll-contain border border-border bg-popover p-1.5 text-popover-foreground",
        resolvedDirection === "up" ? "bottom-full mb-1" : "top-full mt-1"
      )
    )}
  {/if}

  {#if open && !withinDialog && menuPosition}
    <div {@attach portalAttachment}>
      {@render menuContent(
        `left: ${menuPosition.left}px; width: ${menuPosition.width}px; max-height: ${menuMaxHeight}px;${menuPosition.top !== undefined ? ` top: ${menuPosition.top}px;` : ""}${menuPosition.bottom !== undefined ? ` bottom: ${menuPosition.bottom}px;` : ""}`,
        cn(
          "animate-fade-in-fast fixed z-[130] min-w-[210px] rounded-lg shadow-[var(--shadow-menu)] overflow-y-auto overscroll-contain border border-border bg-popover p-1.5 text-popover-foreground",
          resolvedDirection === "up" ? "origin-bottom-right" : "origin-top-right"
        )
      )}
    </div>
  {/if}
</div>
