<script lang="ts">
  import { untrack } from "svelte";
  import { ChevronLeft, ChevronRight } from "@lucide/svelte";
  import { useI18n } from "@/lib/i18n";
  import type { Pager } from "@/lib/types";
  import { cn } from "@/lib/utils";
  import { Button } from "@/components/ui/button";
  import Input from "@/components/ui/input.svelte";

  type PageToken = number | "ellipsis-left" | "ellipsis-right";

  function buildPageTokens(current: number, total: number): PageToken[] {
    if (total <= 7) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }
    const tokens: PageToken[] = [1];
    const left = Math.max(2, current - 1);
    const right = Math.min(total - 1, current + 1);
    if (left > 2) tokens.push("ellipsis-left");
    for (let p = left; p <= right; p += 1) tokens.push(p);
    if (right < total - 1) tokens.push("ellipsis-right");
    tokens.push(total);
    return tokens;
  }

  let {
    pager,
    onSetPage,
    disabled = false,
    variant = "inline",
    showTotal
  }: {
    pager: Pager;
    onSetPage: (page: number) => void;
    disabled?: boolean;
    variant?: "inline" | "floating";
    showTotal?: boolean;
  } = $props();

  const i18n = useI18n();
  const jumpInputId = $props.id();
  const totalPages = $derived(Math.max(1, pager.totalPages));
  let jumpDraft = $state(untrack(() => String(pager.page)));
  let previousPage = $state(untrack(() => pager.page));

  $effect.pre(() => {
    if (previousPage !== pager.page) {
      previousPage = pager.page;
      jumpDraft = String(pager.page);
    }
  });

  const pageTokens = $derived(buildPageTokens(pager.page, totalPages));
  const showFloating = $derived(variant === "floating");
  const hasMultiplePages = $derived(totalPages > 1);
  const shouldShowTotal = $derived((showTotal ?? showFloating) && pager.total > 0);
  const showPagination = $derived(showFloating ? hasMultiplePages : (hasMultiplePages || pager.total > 0));
  const showContainer = $derived(showPagination || shouldShowTotal);
  const totalLabel = $derived(i18n.t("pager.total", { total: pager.total }));
  const jumpAria = $derived(i18n.t("pager.gotoAria", { page: pager.page, totalPages }));

  function commitJump() {
    const next = Number.parseInt(jumpDraft, 10);
    if (!Number.isFinite(next)) {
      jumpDraft = String(pager.page);
      return;
    }
    const clamped = Math.min(Math.max(next, 1), totalPages);
    if (clamped !== pager.page) {
      onSetPage(clamped);
    } else {
      jumpDraft = String(pager.page);
    }
  }

  function onKeyDown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur(); // Commit via onblur and dismiss the numeric keyboard.
    }
  }
</script>

{#if showContainer}
  <div
    class={cn(
      showFloating
        ? "pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-2 pb-1.5 sm:px-4 md:pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:pb-[max(1rem,env(safe-area-inset-bottom))]"
        : "flex shrink-0 justify-center px-2 py-2 lg:px-3 lg:py-3"
    )}
  >
    {#if showPagination}
      <nav
        aria-label={i18n.t("pager.summary", { page: pager.page, totalPages, total: pager.total })}
        class={cn(
          "pointer-events-auto inline-flex max-w-full items-center gap-1 rounded-full border border-border p-0.5 lg:p-1.5",
          showFloating ? "bg-card shadow-[var(--shadow-card)]" : "bg-surface-subtle"
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-surface-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-45"
          disabled={disabled || pager.page <= 1}
          onclick={() => onSetPage(pager.page - 1)}
          aria-label={i18n.t("pager.prev")}
          title={i18n.t("pager.prev")}
        >
          <ChevronLeft class="h-4 w-4" aria-hidden="true" />
        </Button>

        {#if totalPages <= 7}
          <span class="whitespace-nowrap px-1 font-mono text-xs font-medium tabular-nums text-foreground sm:hidden">
            {pager.page} / {totalPages}
          </span>
        {/if}

        <div class="hidden items-center gap-0.5 sm:flex">
          {#each pageTokens as token (token)}
            {#if typeof token === "number"}
              {const active = $derived(token === pager.page)}
              <button
                type="button"
                disabled={disabled || active}
                aria-current={active ? "page" : undefined}
                onclick={() => onSetPage(token)}
                class={cn(
                  "surface-transition focus-ring-inset flex h-8 min-w-8 items-center justify-center whitespace-nowrap rounded-full px-2 font-mono text-xs font-medium tabular-nums disabled:cursor-not-allowed",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-hover hover:text-foreground disabled:opacity-55"
                )}
              >
                {token}
              </button>
            {:else}
              <span class="flex h-8 w-7 items-center justify-center text-xs text-foreground-subtle" aria-hidden="true">…</span>
            {/if}
          {/each}
        </div>

        {#if totalPages > 7}
          <div class="flex items-center gap-1 pr-1 sm:border-l sm:border-border sm:pl-2">
            <label class="sr-only" for={jumpInputId}>{jumpAria}</label>
            <Input
              id={jumpInputId}
              size="sm"
              inputmode="numeric"
              enterkeyhint="go"
              onfocus={(event) => event.currentTarget.select()}
              pattern="[0-9]*"
              class="h-7 w-12 rounded-full border-border bg-background px-0.5 py-0 text-center font-mono text-xs"
              value={jumpDraft}
              {disabled}
              aria-label={jumpAria}
              oninput={(event) => {
                const digits = event.currentTarget.value.replace(/[^0-9]/g, "");
                jumpDraft = digits;
                if (event.currentTarget.value !== digits) {
                  event.currentTarget.value = digits;
                }
              }}
              onblur={commitJump}
              onkeydown={onKeyDown}
            />
            <span class="whitespace-nowrap font-mono text-xs tabular-nums sm:hidden">/ {totalPages}</span>
          </div>
        {/if}

        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-surface-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-45"
          disabled={disabled || pager.page >= totalPages}
          onclick={() => onSetPage(pager.page + 1)}
          aria-label={i18n.t("pager.next")}
          title={i18n.t("pager.next")}
        >
          <ChevronRight class="h-4 w-4" aria-hidden="true" />
        </Button>

        {#if shouldShowTotal}
          <span class="mx-0.5 h-4 w-px shrink-0 bg-border" aria-hidden="true"></span>
          <span class="min-w-0 truncate pl-1.5 pr-2.5 font-mono text-xs text-muted-foreground tabular-nums" title={totalLabel}>
            {totalLabel}
          </span>
        {/if}
      </nav>
    {:else if shouldShowTotal}
      <div
        role="status"
        aria-live="polite"
        class={cn(
          "inline-flex h-7 items-center whitespace-nowrap rounded-full border border-border px-3 lg:h-9 lg:px-3.5 font-mono text-xs text-muted-foreground tabular-nums",
          showFloating ? "bg-card shadow-[var(--shadow-card)]" : "bg-surface-subtle"
        )}
      >
        {totalLabel}
      </div>
    {/if}
  </div>
{/if}
