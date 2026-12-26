<script lang="ts">
  import { Search, X } from "@lucide/svelte";
  import Input from "@/components/ui/input.svelte";
  import { useI18n } from "@/lib/i18n";
  import { cn } from "@/lib/utils";

  let {
    value,
    onChange,
    placeholder,
    ariaLabel,
    compact = false,
    count,
    class: className
  }: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    ariaLabel?: string;
    compact?: boolean;
    count?: number;
    class?: string;
  } = $props();
  const i18n = useI18n();
  const showCount = $derived(!value && typeof count === "number" && count > 0);
</script>

<div class={cn("relative min-w-0 flex-1", className)}>
  <Search
    class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
    aria-hidden="true"
  />
  <Input
    size="sm"
    class={cn(
      "w-full pl-8",
      compact ? "h-8 text-xs" : "h-9 text-sm",
      value || showCount ? "pr-9 pointer-coarse:pr-12" : "pr-3"
    )}
    {value}
    aria-label={ariaLabel}
    title={ariaLabel}
    {placeholder}
    oninput={(event) => onChange(event.currentTarget.value)}
  />
  {#if value}
    <button
      type="button"
      aria-label={i18n.t("common.clear")}
      title={i18n.t("common.clear")}
      class={cn(
        "surface-transition focus-ring-inset absolute top-1/2 right-0.5 flex -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground",
        compact ? "h-7 w-7" : "h-8 w-8"
      )}
      onclick={() => onChange("")}
    >
      <X class="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  {:else if showCount}
    <span
      class="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-xs text-muted-foreground tabular-nums"
      aria-hidden="true"
    >
      {count}
    </span>
  {/if}
</div>
