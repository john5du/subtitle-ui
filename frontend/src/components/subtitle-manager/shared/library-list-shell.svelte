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
  const hasMultiplePages = $derived(Math.max(1, pager.totalPages) > 1);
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
  <div class="shrink-0 px-4 pt-4 pb-2 sm:px-6">
    <div class="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex min-w-0 items-center gap-2.5">
        {#if title}
          <div class="flex min-w-0 items-baseline gap-2">
            <h1 class="truncate text-lg font-semibold tracking-tight text-foreground">{title}</h1>
            {#if pager.total > 0}
              <span class="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
                {pager.total}
              </span>
            {/if}
          </div>
        {/if}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          class="text-muted-foreground hover:text-foreground"
          onclick={() => void onRefresh()}
          disabled={refreshDisabled}
          aria-label={refreshLabel}
          title={refreshLabel}
        >
          {#if busy}
            <SpinnerIcon class="h-4 w-4" />
          {:else}
            <RefreshCw class="h-4 w-4" />
          {/if}
        </Button>
      </div>

      <div class="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
        <ClearableSearchInput
          value={draftQuery.value}
          onChange={(value) => draftQuery.setValue(value)}
          ariaLabel={searchAriaLabel}
          placeholder={searchPlaceholder}
        />
        <div class="flex shrink-0 flex-wrap items-center gap-2">
          {@render sortControl?.()}
        </div>
      </div>
    </div>
  </div>

  <div class="relative flex min-h-0 flex-1 flex-col">
    <ScrollArea bind:viewport={scrollViewport} class="min-h-0 flex-1">
      <div class={cn("px-4 pt-3 sm:px-6 sm:pt-4", hasMultiplePages ? "pb-24" : "pb-6")}>
        {@render children?.()}
      </div>
    </ScrollArea>
    <PagerView {pager} {onSetPage} disabled={pending} variant="floating" />
  </div>
</div>
