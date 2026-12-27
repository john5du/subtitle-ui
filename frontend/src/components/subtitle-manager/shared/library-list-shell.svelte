<script lang="ts">
  import type { Snippet } from "svelte";
  import { RefreshCw } from "@lucide/svelte";
  import { Button } from "@/components/ui/button";
  import ScrollArea from "@/components/ui/scroll-area.svelte";
  import type { Pager } from "@/lib/types";
  import { cn } from "@/lib/utils";
  import ClearableSearchInput from "./clearable-search-input.svelte";
  import { SpinnerIcon } from "./pending-state.ts";
  import PagerView from "./pager-view.svelte";
  import { createDebouncedDraftQuery } from "./use-debounced-draft-query.svelte.ts";

  let {
    title,
    query,
    onQueryChange,
    searchAriaLabel,
    searchPlaceholder,
    sortControl,
    onRefresh,
    refreshing,
    refreshDisabled,
    refreshLabel,
    pending,
    pager,
    onSetPage,
    children
  }: {
    title?: string;
    query: string;
    onQueryChange: (value: string) => void;
    searchAriaLabel: string;
    searchPlaceholder: string;
    sortControl?: Snippet;
    onRefresh: () => void | Promise<void>;
    refreshing: boolean;
    refreshDisabled: boolean;
    refreshLabel: string;
    pending: boolean;
    pager: Pager;
    onSetPage: (page: number) => void;
    children?: Snippet;
  } = $props();

  const draftQuery = createDebouncedDraftQuery(() => query, (value) => onQueryChange(value));
  let scrollViewport = $state<HTMLDivElement | null>(null);
  const hasFloatingCapsule = $derived(Math.max(1, pager.totalPages) > 1 || pager.total > 0);
  const busy = $derived(pending || refreshing);
  let previousPage: number | null = null;

  $effect(() => {
    const page = pager.page;
    const previous = previousPage;
    previousPage = page;
    if (previous === null || previous === page) return;
    scrollViewport?.scrollTo({ top: 0, left: 0 });
  });
</script>

<div class="flex h-full min-h-0 flex-col bg-background" aria-busy={busy || undefined}>
  {#if title}
    <h1 class="sr-only">{title}</h1>
  {/if}

  <!-- Mobile-only compact single-row search/sort/refresh bar (desktop controls live in unified top bar) -->
  <div class="shrink-0 border-b border-border/80 bg-sidebar px-2.5 pb-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] md:hidden">
    <div class="@container flex w-full items-center gap-1.5">
      <ClearableSearchInput
        value={draftQuery.value}
        onChange={(value) => draftQuery.setValue(value)}
        ariaLabel={searchAriaLabel}
        placeholder={searchPlaceholder}
      />
      {@render sortControl?.()}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        class="shrink-0 text-muted-foreground hover:text-foreground"
        onclick={() => void onRefresh()}
        disabled={refreshDisabled}
        aria-label={refreshLabel}
        title={refreshLabel}
      >
        {#if busy}
          <SpinnerIcon class="h-4 w-4" />
        {:else}
          <RefreshCw class="h-4 w-4" aria-hidden="true" />
        {/if}
      </Button>
    </div>
  </div>

  <div class="relative flex min-h-0 flex-1 flex-col">
    <ScrollArea bind:viewport={scrollViewport} class="min-h-0 flex-1">
      <div class={cn("px-2.5 pt-2.5 sm:px-4 sm:pt-3 lg:px-6 lg:pt-5", hasFloatingCapsule ? "pb-16 lg:pb-24" : "pb-6")}>
        {@render children?.()}
      </div>
    </ScrollArea>
    <PagerView {pager} {onSetPage} disabled={pending} variant="floating" />
  </div>
</div>
