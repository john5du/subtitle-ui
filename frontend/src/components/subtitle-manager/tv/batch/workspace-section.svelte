<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "@/lib/utils";

  let {
    icon,
    title,
    description,
    children,
    className,
    aside
  }: {
    icon: Snippet;
    title: string;
    description?: string;
    children: Snippet;
    className?: string;
    aside?: Snippet;
  } = $props();
</script>

<section class={cn("space-y-3", className)}>
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="min-w-0">
      <div class="flex items-center gap-2">
        <span class="text-foreground-muted">{@render icon()}</span>
        <h3 class="text-sm font-semibold text-foreground-muted">{title}</h3>
      </div>
      {#if description}
        <p class="mt-0.5 text-sm text-muted-foreground">{description}</p>
      {/if}
    </div>
    {#if aside}
      <div class="flex shrink-0 flex-wrap items-center gap-2">{@render aside()}</div>
    {/if}
  </div>
  <div>{@render children()}</div>
</section>
