<script lang="ts">
  import { useI18n, type Locale } from "@/lib/i18n";
  import { settingsSelectClassName } from "@/components/ui/control-sizes";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

  let { class: className = settingsSelectClassName }: { class?: string } = $props();

  const i18n = useI18n();
  const items = $derived([
    { value: "en", label: i18n.t("locale.english") },
    { value: "zh-CN", label: i18n.t("locale.zh-CN") }
  ]);
  const selectedLabel = $derived(i18n.locale === "en" ? i18n.t("locale.english") : i18n.t("locale.zh-CN"));
</script>

<Select
  value={i18n.locale}
  onValueChange={(value) => i18n.setLocale(value as Locale)}
  items={items}
>
  <SelectTrigger size="sm" class={className} aria-label={i18n.t("locale.label")}>
    <span>{selectedLabel}</span>
  </SelectTrigger>
  <SelectContent>
    {#each items as option (option.value)}
      <SelectItem value={option.value} label={option.label}>{option.label}</SelectItem>
    {/each}
  </SelectContent>
</Select>
