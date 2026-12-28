<script lang="ts" generics="T extends string">
  import { ArrowDown, ArrowUp, ListFilter } from "@lucide/svelte";
  import { useI18n, type MessageKey } from "@/lib/i18n";
  import { cn } from "@/lib/utils";
  import { Button } from "@/components/ui/button";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

  let {
    value,
    order,
    options,
    onValueChange,
    onToggleOrder,
    compact = false
  }: {
    value: T;
    order: "asc" | "desc";
    options: { value: T; labelKey: MessageKey }[];
    onValueChange: (value: T) => void;
    onToggleOrder: () => void;
    compact?: boolean;
  } = $props();

  const i18n = useI18n();
  const orderLabel = $derived(order === "desc" ? i18n.t("common.sortDescending") : i18n.t("common.sortAscending"));
  const selected = $derived(options.find((option) => option.value === value));
  const fieldLabel = $derived(selected ? i18n.t(selected.labelKey) : i18n.t("common.sortBy"));
  const selectItems = $derived(options.map((option) => ({ value: option.value, label: i18n.t(option.labelKey) })));
</script>

<div class="flex shrink-0 items-center gap-1.5">
  <Select value={value} onValueChange={(next) => onValueChange(next as T)} items={selectItems}>
    <SelectTrigger
      size="sm"
      class={cn(
        "shrink-0 justify-center px-0 text-xs",
        compact
          ? "h-8 w-8 @max-[33rem]:rounded-full @max-[33rem]:bg-transparent @max-[33rem]:[&>svg:last-child]:hidden @min-[33rem]:w-36 @min-[33rem]:justify-between @min-[33rem]:px-3"
          : "w-9 @max-[25rem]:rounded-full @max-[25rem]:bg-transparent @max-[25rem]:[&>svg:last-child]:hidden @min-[25rem]:w-36 @min-[25rem]:justify-between @min-[25rem]:px-3"
      )}
      aria-label={`${i18n.t("common.sortBy")}: ${fieldLabel}`}
      title={fieldLabel}
    >
      <ListFilter class={cn("size-4", compact ? "@min-[33rem]:hidden" : "@min-[25rem]:hidden")} aria-hidden="true" />
      <span class={compact ? "@max-[33rem]:hidden" : "@max-[25rem]:hidden"}>{fieldLabel}</span>
    </SelectTrigger>
    <SelectContent>
      {#each options as option (option.value)}
        <SelectItem value={option.value} label={i18n.t(option.labelKey)}>{i18n.t(option.labelKey)}</SelectItem>
      {/each}
    </SelectContent>
  </Select>
  <Button
    type="button"
    variant="outline"
    size="icon-sm"
    class={cn("px-0", compact && "h-8 w-8")}
    aria-label={`${fieldLabel} (${orderLabel})`}
    title={orderLabel}
    onclick={onToggleOrder}
  >
    {#if order === "desc"}
      <ArrowDown class="size-4" aria-hidden="true" />
    {:else}
      <ArrowUp class="size-4" aria-hidden="true" />
    {/if}
  </Button>
</div>
