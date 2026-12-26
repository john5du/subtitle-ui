<script lang="ts">
  import type { Snippet } from "svelte";
  import { SearchX } from "@lucide/svelte";
  import { Button } from "@/components/ui/button";
  import { useI18n } from "@/lib/i18n";
  import { cn } from "@/lib/utils";

  let { children, class: className, padded = true, onClearSearch }: {
    children?: Snippet;
    class?: string;
    padded?: boolean;
    onClearSearch?: () => void;
  } = $props();
  const i18n = useI18n();
</script>

<div
  class={cn(
    "rounded-card border border-dashed border-border bg-card/60 text-center text-sm text-muted-foreground",
    padded ? "flex min-h-[min(var(--panel-min-h),45dvh)] items-center justify-center p-6" : "px-6 py-12",
    className
  )}
>
  {#if onClearSearch}
    <div class="flex flex-col items-center gap-3">
      <SearchX class="size-5" aria-hidden="true" />
      <div role="status">{@render children?.()}</div>
      <Button type="button" size="sm" variant="outline" onclick={onClearSearch}>{i18n.t("common.clearSearch")}</Button>
    </div>
  {:else}
    {@render children?.()}
  {/if}
</div>
