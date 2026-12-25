<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import { useTheme, type ThemePreference } from "@/lib/theme";
  import { settingsSelectClassName } from "@/components/ui/control-sizes";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

  let { class: className = settingsSelectClassName }: { class?: string } = $props();
  const theme = useTheme();
  const i18n = useI18n();
  const themeItems = $derived([
    { value: "system", label: i18n.t("theme.system") },
    { value: "light", label: i18n.t("theme.light") },
    { value: "dark", label: i18n.t("theme.dark") }
  ]);
</script>

<Select value={theme.theme} onValueChange={(value) => theme.setTheme(value as ThemePreference)} items={themeItems}>
  <SelectTrigger size="sm" class={className} aria-label={i18n.t("sidebar.changeTheme")}>
    <span>{theme.theme === "light" ? i18n.t("theme.light") : theme.theme === "dark" ? i18n.t("theme.dark") : i18n.t("theme.system")}</span>
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="system" label={i18n.t("theme.system")}>{i18n.t("theme.system")}</SelectItem>
    <SelectItem value="light" label={i18n.t("theme.light")}>{i18n.t("theme.light")}</SelectItem>
    <SelectItem value="dark" label={i18n.t("theme.dark")}>{i18n.t("theme.dark")}</SelectItem>
  </SelectContent>
</Select>
