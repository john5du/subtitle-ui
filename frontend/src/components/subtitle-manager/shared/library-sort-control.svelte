<script lang="ts" generics="T extends string">
  import { useI18n, type MessageKey } from "@/lib/i18n";
  import { Button } from "@/components/ui/button";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

  let {
    value,
    order,
    options,
    onValueChange,
    onToggleOrder
  }: {
    value: T;
    order: "asc" | "desc";
    options: { value: T; labelKey: MessageKey }[];
    onValueChange: (value: T) => void;
    onToggleOrder: () => void;
  } = $props();

  const i18n = useI18n();
  const orderLabel = $derived(order === "desc" ? i18n.t("common.sortDescending") : i18n.t("common.sortAscending"));
  const selected = $derived(options.find((option) => option.value === value));
  const fieldLabel = $derived(selected ? i18n.t(selected.labelKey) : i18n.t("common.sortBy"));
  const selectItems = $derived(options.map((option) => ({ value: option.value, label: i18n.t(option.labelKey) })));
</script>

<div class="flex items-center gap-1.5">
  <Select value={value} onValueChange={(next) => onValueChange(next as T)} items={selectItems}>
    <SelectTrigger size="sm" class="w-[7.5rem] shrink-0 px-2.5 text-sm sm:w-[132px]" aria-label={i18n.t("common.sortBy")}>
      <span>{fieldLabel}</span>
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
    class="px-0"
    aria-label={`${fieldLabel} · ${orderLabel}`}
    title={orderLabel}
    onclick={onToggleOrder}
  >
    <span class="text-sm" aria-hidden="true">{order === "desc" ? "↓" : "↑"}</span>
  </Button>
</div>
